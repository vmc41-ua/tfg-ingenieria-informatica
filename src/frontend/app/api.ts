export type Profile = { id: string; name: string; birthDate: string; canManage: boolean; avatar?:string; color?:string; photoUrl?:string|null };

export type PhotoAdjustment = { x: number; y: number; width: number; height: number; quarterTurns: number; brightness?: number; contrast?: number; warmth?: number; filter?: number };

export type Artwork = {
  id: string;
  childProfileId: string;
  title: string;
  description: string | null;
  creationDate: string;
  originalStatus: 1 | 2 | 3;
  originalLocation: string | null;
  creationPlace?: string | null;
  photoUrl: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  adjustment?: PhotoAdjustment;
  labels: string[];
  isFavorite: boolean;
  hasVoiceNote?: boolean;
};

export const originalStatuses = { 1: "Guardado", 2: "Regalado", 3: "Retirado" };

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function api<T = void>(path: string, method = "GET", data?: FormData | object): Promise<T> {
  const request: RequestInit = { method, cache: "no-store", signal: AbortSignal.timeout(method === "GET" ? 30_000 : 120_000) };
  if (data instanceof FormData) {
    request.body = data;
  } else if (data) {
    request.headers = { "Content-Type": "application/json" };
    request.body = JSON.stringify(data);
  }

  const response = await fetch(`/api${path}`, request);
  if (!response.ok) {
    const problem = await response.json().catch(() => undefined);
    const errors = problem?.errors ? Object.values(problem.errors).flat().join(" ") : "";
    const message = errors || (response.status === 409 && typeof problem?.title === "string" ? problem.title : "") || (response.status === 413 ? "La fotografía supera los 10 MiB." : "No se pudo completar la operación.");
    throw new ApiError(response.status, message);
  }

  if (!response.headers.get("content-type")?.includes("application/json")) {
    return undefined as T;
  }

  return response.json();
}

export function dateLabel(date: string) {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(date + "T00:00:00Z"));
}

export function localDate() {
  const today = new Date();
  const local = new Date(today.getTime() - today.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function ageAt(birthDate: string, date: string) {
  const years = Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return date.slice(5) < birthDate.slice(5) ? years - 1 : years;
}
