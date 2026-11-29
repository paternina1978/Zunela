# Prueba rápida en producción (2 cuentas)

URL: https://zunela-production.up.railway.app

Usá **dos navegadores** o uno normal + uno privado (cada uno = una cuenta).

## Preparación

0. En Supabase SQL Editor (si aún no), en este orden:
   - `supabase/migrations/019_private_messages_accepted.sql` (chat solo con conexión aceptada)
   - `supabase/migrations/020_list_discover_profiles.sql` (personas remotas en Descubrir)
   - `supabase/migrations/021_security_harden_profiles_chat_contact.sql` (privacidad + anti-fuga + contacto con match)
   - O pegar `supabase/apply-all.sql` en un proyecto vacío.
1. Cuenta **A**: crear cuenta → perfil (ciudad + profesión) → intereses.
2. En A → **Cuenta** → **Soy el primer administrador** (solo la primera vez, si aún no hay admin).
3. Cuenta **B** (otra ventana): crear cuenta → perfil → intereses.

## Match y chat (personas)

No hay invitación por correo entre personas. Cada cuenta se registra sola; luego se encuentran en Descubrir.

1. **Todas** las cuentas: Perfil (ciudad + profesión) → Intereses (al menos 1 interés y 1 objetivo) → Guardar.
2. En **A** → Descubrir → filtro **Personas** + **Toda Colombia** → abrir B → enviar interés.
3. En **B** → Conexiones → **Aceptar** (con la pestaña abierta se actualiza sola ~cada 20 s; también podés enfocar o pulsar Actualizar en el chat).
4. Mensajes → escribir (el hilo se refresca solo mientras la pestaña esté visible).
5. Contacto externo: ambas en **prueba Premium** (Cuenta) → Permisos en el chat.

## Comunidad

1. Cualquier cuenta → Descubrir → **Crear una comunidad**.
2. **Pública** (Gratis, con cupo): sale en Descubrir y cualquiera se une.
3. **Privada / por invitación**: requieren prueba Premium en Cuenta; **no** salen en el listado público. En la ficha (acceso invitación) invitá a personas **ya conectadas** (si no hay conexiones, el aviso te manda a Conexiones).
4. Cuenta B: entra / acepta invitación → publica o escribe en el chat de la comunidad (mismo cupo diario que el chat privado).

## Reportes (moderación humana)

1. En Mensajes o chat de comunidad → **Reportar** (verás confirmación en pantalla).
2. Con la cuenta admin/moderador → **Admin** → sección Reportes (se actualiza sola con la pestaña abierta) → **Marcar revisado**.
3. Quien reportó recibe un aviso en Cuenta: revisión manual, sin sanción automática.

## Si algo falla

| Síntoma | Qué hacer |
|---------|-----------|
| No ves a la otra persona | Perfil + intereses en **ambas**; filtros Personas + Toda Colombia; Admin → umbral = 0. En Supabase: `select id, visible_name, city from profiles;` (deben salir las 3). Recargá Descubrir tras el deploy de sesión. |
| Solo ves oportunidades/comunidades | Cambiar filtro a Personas |
| “Conversación cerrada” | Aceptar en Conexiones; reabrir Mensajes |
| Error de permisos al leer/enviar chat | Aplicar migración **019** en cloud |
| No salen personas remotas | Aplicar migración **020**; Admin → umbral afinidad = 0 |
| Ya te enviaron interés | Ir a Conexiones y aceptar (o banner en la ficha de la persona) |
| Fondo oscuro / logo viejo | Borrar datos del sitio en ese celular |

Google OAuth sigue **pausado**. Acceso solo con correo y contraseña.
