---
id: WP-17
title: Newsletter y emails (Resend)
status: in_progress
size: S
depends_on: []
owner: hammad
external: false
tasks_done: 2
tasks_total: 4
issue: null
subtitle: Reconfigurar el alta y las bajas
---

# WP-17 — Newsletter y emails (Resend)

## Qué es

El formulario de novedades recoge el consentimiento y registra el alta como pendiente en Neon. Resend envía un enlace que pide confirmar mediante un botón antes de incorporar la dirección al boletín.

- [x] **Doble confirmación.** Enlace ES/EN, caducidad de 48 horas y límite de reenvío de 24 horas por correo. Las altas previas quedan pendientes y no reciben un envío automático.
- [ ] **Límite por IP.** Configurar la regla de Vercel Firewall descrita en la política de seguridad.
- [x] **Bajas.** Token firmado reproducible para enlaces futuros y borrado del registro al pulsar el botón de baja.
- [ ] **Envío del boletín.** Definir el envío a los confirmados e incluir el enlace de baja en cada correo.
  Propuesta: Broadcasts de Resend, con su editor y su propio cupo, para no gastar el del login y los pases (100 correos al día en el plan gratis). Haría falta sincronizar altas y bajas entre Neon y Resend, y contarlo en la política de privacidad.

## Por qué es raíz

Afecta a la web que ya está publicada y no necesita el backend nuevo.

## Fuera de alcance

- Contactos de compradores entre ediciones → WP-12
- Emails de cambios de horario → WP-15 (cerrado por ahora)

## Estado

Implementados el flujo de alta y baja y la página de privacidad en español e inglés. Revisión de código y seguridad aplicada (2026-12-06): token en el fragmento, confirmación en una sentencia, fechas en SQL, respuesta mínima de 1,5 s, tope de 50 confirmaciones por hora y purga de pendientes caducadas a 30 días. Pendiente del equipo: filas anteriores a WP-17 y `NEWSLETTER_SECRET` (ver [Decisiones](../architecture/DECISIONS.md)). Antes de publicar, aplicar el esquema de `db/schema.sql`, completar y revisar los pendientes de privacidad, configurar el Firewall y verificar en preview el envío, los rewrites y ambos POST. Consultar [Seguridad y datos](../security/SECURITY_POLICY.md) para el procedimiento y las variables.
