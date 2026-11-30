"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  api,
  json,
  uploadImage,
  type Block,
  type Education,
  type Experience,
  type GitHubAccount,
  type GitHubRepo,
  type Link,
  type Profile,
  type Project,
  type Review,
  type Service,
  type Skill,
  type SpokenLanguage,
  type TemplateName,
  type UsernameCheck,
} from "@/lib/api";

export const keys = {
  profile: ["me", "profile"] as const,
  collection: (name: CollectionName) => ["me", name] as const,
  github: ["me", "github"] as const,
  githubRepos: ["me", "github", "repos"] as const,
};

function toastError(error: Error) {
  toast.error(error.message || "Не удалось сохранить");
}

// --- Profile -------------------------------------------------------------

export function useProfile() {
  return useQuery({ queryKey: keys.profile, queryFn: () => api<Profile>("/me/profile") });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Profile>) => api<Profile>("/me/profile", json("PATCH", data)),
    onSuccess: (profile) => queryClient.setQueryData(keys.profile, profile),
  });
}

export function useAvatar() {
  const queryClient = useQueryClient();
  const onSuccess = (profile: Profile) => queryClient.setQueryData(keys.profile, profile);
  return {
    upload: useMutation({
      mutationFn: (file: File) => uploadImage<Profile>("/me/profile/avatar", file),
      onSuccess,
      onError: toastError,
    }),
    remove: useMutation({
      mutationFn: () => api<Profile>("/me/profile/avatar", { method: "DELETE" }),
      onSuccess,
      onError: toastError,
    }),
  };
}

// --- Ordered collections: links, projects, skills, blocks ----------------

type Collections = {
  links: Link;
  projects: Project;
  skills: Skill;
  blocks: Block;
  experience: Experience;
  education: Education;
  languages: SpokenLanguage;
  services: Service;
  /** No create or reorder: reviews come from clients, newest first */
  reviews: Review;
};
export type CollectionName = keyof Collections;

export function useCollection<N extends CollectionName>(name: N) {
  type Item = Collections[N];
  const queryClient = useQueryClient();
  const key = keys.collection(name);
  const base = `/me/${name}`;

  const setItems = (update: (items: Item[]) => Item[]) =>
    queryClient.setQueryData<Item[]>(key, (items) => update(items ?? []));
  const replace = (item: Item) => setItems((items) => items.map((i) => (i.id === item.id ? item : i)));

  const list = useQuery({ queryKey: key, queryFn: () => api<Item[]>(base) });

  const create = useMutation({
    mutationFn: (data: Partial<Item>) => api<Item>(base, json("POST", data)),
    onSuccess: (item) => setItems((items) => [...items, item]),
  });

  const update = useMutation({
    mutationFn: ({ id, ...data }: Partial<Item> & { id: number }) =>
      api<Item>(`${base}/${id}`, json("PATCH", data)),
    onSuccess: replace,
  });

  const remove = useMutation({
    mutationFn: (id: number) => api<null>(`${base}/${id}`, { method: "DELETE" }),
    onSuccess: (_, id) => setItems((items) => items.filter((i) => i.id !== id)),
    onError: toastError,
  });

  // Optimistic: the list is reordered immediately, rolled back if the server refuses
  const reorder = useMutation({
    mutationFn: (ids: number[]) => api<null>(`${base}/reorder`, json("POST", { ids })),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Item[]>(key);
      setItems((items) => ids.map((id) => items.find((i) => i.id === id)!).filter(Boolean));
      return { previous };
    },
    onError: (error, _, context) => {
      queryClient.setQueryData(key, context?.previous);
      toastError(error);
    },
  });

  return { list, create, update, remove, reorder, replace };
}

// --- Starter templates ---------------------------------------------------

export function useApplyTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (template: TemplateName) => api<Block[]>("/me/template", json("POST", { template })),
    onSuccess: (blocks) => {
      queryClient.setQueryData(keys.collection("blocks"), blocks);
      // The template also switches the theme
      return queryClient.invalidateQueries({ queryKey: keys.profile });
    },
  });
}

// --- GitHub --------------------------------------------------------------

type GitHubStatus = { account: GitHubAccount | null };

export function useGitHub() {
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: keys.github, queryFn: () => api<GitHubStatus>("/me/github") });
  const onSuccess = (data: GitHubStatus) => {
    queryClient.setQueryData(keys.github, data);
    return queryClient.invalidateQueries({ queryKey: keys.githubRepos });
  };

  return {
    status,
    connect: useMutation({
      mutationFn: (login: string) => api<GitHubStatus>("/me/github", json("PUT", { login })),
      onSuccess,
    }),
    sync: useMutation({
      mutationFn: () => api<GitHubStatus>("/me/github/sync", json("POST")),
      onSuccess,
      onError: toastError,
    }),
    disconnect: useMutation({
      mutationFn: () => api<null>("/me/github", { method: "DELETE" }),
      onSuccess: () => onSuccess({ account: null }),
      onError: toastError,
    }),
  };
}

export function useGitHubRepos(enabled: boolean) {
  const queryClient = useQueryClient();
  const repos = useQuery({
    queryKey: keys.githubRepos,
    queryFn: () => api<GitHubRepo[]>("/me/github/repos"),
    enabled,
  });
  const importRepos = useMutation({
    mutationFn: (names: string[]) =>
      api<{ created: number; skipped: number }>("/me/github/import", json("POST", { names })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.githubRepos }),
        queryClient.invalidateQueries({ queryKey: keys.collection("projects") }),
      ]),
  });
  return { repos, importRepos };
}

// --- Username availability ------------------------------------------------

/** Debounced check against /username-check; `undefined` while typing or for invalid input. */
export function useUsernameCheck(username: string, delay = 400) {
  const [debounced, setDebounced] = useState(username);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(username), delay);
    return () => clearTimeout(timer);
  }, [username, delay]);

  const valid = /^[a-zA-Z0-9_]{3,32}$/.test(debounced);
  const query = useQuery({
    queryKey: ["username-check", debounced.toLowerCase()],
    queryFn: () => api<UsernameCheck>(`/username-check?username=${encodeURIComponent(debounced)}`),
    enabled: valid,
    staleTime: 30_000,
  });
  const settled = debounced === username && valid;
  return settled ? query.data : undefined;
}
