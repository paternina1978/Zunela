/**
 * Chat privado remoto (UUID). Exige conexión accepted entre las partes (validado en app).
 */

import { isRemotePersonId, remoteHasAcceptedConnection } from "@/lib/remote/connections";
import { remoteIdentityAvailable } from "@/lib/remote/identity";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type RemotePrivateMessage = {
  id: string;
  from: "me" | "them";
  body: string;
  at: string;
};

export type RemoteThreadResult = {
  messages: RemotePrivateMessage[];
  error: string | null;
};

type MessageRow = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
};

function mapRemoteMessageError(raw: string) {
  const text = raw.toLowerCase();
  if (text.includes("jwt") || text.includes("session") || text.includes("not authenticated")) {
    return "La sesión remota expiró. Vuelve a ingresar.";
  }
  if (text.includes("row-level security") || text.includes("rls") || text.includes("policy")) {
    return "No se pudo leer el chat (permisos). Confirma la conexión aceptada y la migración 019 en Supabase.";
  }
  if (text.includes("failed to fetch") || text.includes("network")) {
    return "Sin red con el servidor. Revisa la conexión e inténtalo de nuevo.";
  }
  return "No se pudo cargar el chat. Inténtalo de nuevo en unos segundos.";
}

export async function fetchRemoteThread(personId: string): Promise<RemoteThreadResult> {
  const client = getSupabaseBrowserClient();
  if (!client || !remoteIdentityAvailable() || !isRemotePersonId(personId)) {
    return { messages: [], error: null };
  }
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    return { messages: [], error: "No hay sesión remota para leer el chat." };
  }

  const { data, error } = await client
    .from("private_messages")
    .select("*")
    .or(
      `and(sender_id.eq.${user.id},recipient_id.eq.${personId}),and(sender_id.eq.${personId},recipient_id.eq.${user.id})`,
    )
    .order("created_at", { ascending: true });

  if (error) {
    return { messages: [], error: mapRemoteMessageError(error.message) };
  }

  return {
    messages: ((data ?? []) as MessageRow[]).map((row) => ({
      id: row.id,
      from: row.sender_id === user.id ? ("me" as const) : ("them" as const),
      body: row.body,
      at: row.created_at,
    })),
    error: null,
  };
}

export async function sendRemotePrivateMessage(
  personId: string,
  body: string,
): Promise<string | null> {
  const client = getSupabaseBrowserClient();
  if (!client || !remoteIdentityAvailable()) {
    return "El backend remoto no está configurado.";
  }
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    return "No hay sesión remota.";
  }
  if (!isRemotePersonId(personId)) {
    return "Esta conversación no usa el chat remoto.";
  }
  if (!(await remoteHasAcceptedConnection(personId))) {
    return "Solo puedes escribir cuando la conexión está aceptada.";
  }
  if (!body.trim()) {
    return "Escribe un mensaje antes de enviar.";
  }

  const { error } = await client.from("private_messages").insert({
    sender_id: user.id,
    recipient_id: personId,
    body: body.trim(),
  });
  if (!error) {
    return null;
  }
  const text = error.message.toLowerCase();
  if (text.includes("contact not allowed")) {
    return "No se envió: el correo, teléfono, enlaces o redes no se comparten en el chat.";
  }
  if (text.includes("row-level security") || text.includes("policy")) {
    return "No se pudo enviar (permisos). Confirma que la conexión está aceptada y la migración 019 en Supabase.";
  }
  if (text.includes("failed to fetch") || text.includes("network")) {
    return "Sin red con el servidor. El mensaje no se envió.";
  }
  return error.message;
}

/** Mensajes enviados por mí hoy (UTC local del navegador vía ISO day start). */
export async function countRemoteSentToday(): Promise<number> {
  const client = getSupabaseBrowserClient();
  if (!client || !remoteIdentityAvailable()) {
    return 0;
  }
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    return 0;
  }
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const { count, error } = await client
    .from("private_messages")
    .select("id", { count: "exact", head: true })
    .eq("sender_id", user.id)
    .gte("created_at", start.toISOString());
  if (error) {
    return 0;
  }
  return count ?? 0;
}
