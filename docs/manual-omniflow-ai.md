# Manual de Usuario — OmniFlow AI

**Versión 1.0 · 2026**

---

## Índice

1. [Primeros pasos](#1-primeros-pasos)
2. [Inicio de sesión y registro](#2-inicio-de-sesión-y-registro)
3. [Panel principal (Dashboard)](#3-panel-principal-dashboard)
4. [Bandeja de entrada unificada (Inbox)](#4-bandeja-de-entrada-unificada-inbox)
5. [Pipeline de ventas](#5-pipeline-de-ventas)
6. [Contactos](#6-contactos)
7. [Prospectos (Leads)](#7-prospectos-leads)
8. [Campañas de marketing](#8-campañas-de-marketing)
9. [Automatizaciones](#9-automatizaciones)
10. [Agentes de IA](#10-agentes-de-ia)
11. [Base de conocimiento](#11-base-de-conocimiento)
12. [Análisis y reportes](#12-análisis-y-reportes)
13. [Gestión de usuarios (Administradores)](#13-gestión-de-usuarios-administradores)
14. [Configuración de cuenta](#14-configuración-de-cuenta)
15. [Preguntas frecuentes](#15-preguntas-frecuentes)

---

## 1. Primeros pasos

OmniFlow AI es una plataforma CRM de automatización omnicanal que centraliza tus conversaciones, prospectos, ventas y campañas en un solo lugar, potenciada por inteligencia artificial.

**Requisitos:**
- Navegador moderno (Chrome, Firefox, Safari, Edge)
- Conexión a internet
- Cuenta de Replit (gratuita) para iniciar sesión

---

## 2. Inicio de sesión y registro

### Iniciar sesión

1. Ingresa a la URL de la plataforma
2. Verás la pantalla de bienvenida con dos opciones:
   - **Continue with Google** — inicia sesión con tu cuenta de Google a través de Replit
   - **Sign in** — inicia sesión con tu cuenta de Replit directamente
3. Al hacer clic en cualquiera de los dos botones serás redirigido al sistema de autenticación seguro
4. Autoriza el acceso y serás llevado automáticamente al panel principal

### Crear una cuenta nueva

- Haz clic en **"Create account"** debajo de los botones de inicio de sesión
- Serás llevado al proceso de registro de Replit donde podrás crear tu cuenta con email o Google

### Roles de usuario

| Rol | Descripción |
|-----|-------------|
| **Administrador** | Acceso completo a todas las funciones, incluyendo gestión de usuarios |
| **Usuario** | Acceso a todas las funciones excepto gestión de usuarios |

> El primer usuario en registrarse en la plataforma queda automáticamente como Administrador.

---

## 3. Panel principal (Dashboard)

El Dashboard es la primera pantalla que verás al iniciar sesión. Muestra un resumen en tiempo real del estado de tu negocio.

### Métricas disponibles

- **Ingresos totales** — suma de todos los tratos cerrados
- **Total de tratos** — número de deals activos en el pipeline
- **Nuevos contactos** — contactos añadidos recientemente
- **Tasa IA** — porcentaje de conversaciones manejadas por los agentes de IA

### Gráficos

- **Tendencia de ingresos** — evolución mensual de ventas
- **Actividad reciente** — últimas acciones registradas en el sistema
- **Rendimiento del equipo** — comparativa entre miembros

---

## 4. Bandeja de entrada unificada (Inbox)

La Bandeja de entrada centraliza todos los mensajes de tus canales en un solo lugar.

### Funciones principales

- **Ver conversaciones** — lista de todas las conversaciones activas, ordenadas por fecha
- **Abrir una conversación** — haz clic en cualquier conversación para ver el historial completo
- **Responder** — escribe tu mensaje en el campo inferior y presiona **Send**
- **Generar respuesta con IA** — haz clic en **"AI Reply"** para que el agente de IA redacte una respuesta automática basada en el contexto
- **Filtrar por estado** — usa los filtros para ver conversaciones abiertas, cerradas o pendientes
- **Asignar a agente** — cambia el agente responsable de una conversación desde el panel lateral

### Estados de conversación

| Estado | Descripción |
|--------|-------------|
| **Abierta** | Conversación activa, requiere atención |
| **Cerrada** | Conversación resuelta |
| **Pendiente** | En espera de respuesta del cliente |

---

## 5. Pipeline de ventas

El Pipeline muestra tus tratos organizados en un tablero Kanban visual por etapas.

### Etapas predeterminadas

1. **Prospección** — tratos nuevos identificados
2. **Calificación** — se evalúa si el prospecto encaja
3. **Propuesta** — se envió una propuesta al cliente
4. **Negociación** — en proceso de acuerdo
5. **Cerrado Ganado / Cerrado Perdido** — resultado final

### Cómo usar el Pipeline

- **Agregar trato** — haz clic en **"+ Add Deal"** en cualquier columna
- **Mover un trato** — arrastra y suelta la tarjeta entre columnas
- **Ver detalles** — haz clic en la tarjeta para ver toda la información del trato
- **Editar** — modifica valor, fecha de cierre estimada, probabilidad y notas
- **Eliminar** — usa el botón de eliminar dentro de la tarjeta (confirmación requerida)

### Información de cada trato

- Nombre del trato y empresa
- Valor estimado en dinero
- Etapa actual y probabilidad de cierre
- Fecha de cierre estimada
- Tags o etiquetas

---

## 6. Contactos

La sección Contactos almacena toda la información de tus clientes y prospectos.

### Agregar un contacto

1. Haz clic en **"+ New Contact"**
2. Completa los campos: nombre, email, teléfono, empresa, cargo
3. Haz clic en **"Save"**

### Buscar y filtrar

- Usa la barra de búsqueda superior para buscar por nombre, email o empresa
- Usa los filtros para segmentar por estado, fuente o fecha de creación

### Acciones disponibles

- **Editar** — actualiza cualquier información del contacto
- **Eliminar** — elimina el contacto (confirmación requerida)
- **Ver historial** — accede a todas las interacciones previas

---

## 7. Prospectos (Leads)

Los Leads son contactos con interés potencial en tus productos o servicios antes de convertirse en clientes.

### Agregar un prospecto

1. Haz clic en **"+ New Lead"**
2. Ingresa nombre, email, empresa y fuente del lead
3. Asigna una puntuación (score) del 1 al 100
4. Selecciona el estado: Nuevo, Contactado, Calificado, Descalificado
5. Guarda con **"Save"**

### Convertir un lead

Cuando un lead está listo para avanzar, puedes convertirlo directamente en un Contacto y crear un Trato en el Pipeline desde su perfil.

### Scoring de leads

La puntuación (de 0 a 100) te ayuda a priorizar a quién contactar primero. Un score alto indica mayor probabilidad de conversión.

---

## 8. Campañas de marketing

Desde Campañas puedes crear y gestionar tus campañas de email, SMS o multicanal.

### Crear una campaña

1. Haz clic en **"+ New Campaign"**
2. Asigna un nombre y selecciona el tipo: Email, SMS, WhatsApp, Multicanal
3. Define el estado inicial: Borrador, Programada o Activa
4. Completa asunto y contenido del mensaje
5. Guarda y cuando esté lista, haz clic en **"Send"** para enviarla

### Estados de campaña

| Estado | Descripción |
|--------|-------------|
| **Borrador** | En preparación, no enviada |
| **Programada** | Lista para enviarse en una fecha futura |
| **Activa** | Enviada y en curso |
| **Pausada** | Detenida temporalmente |
| **Completada** | Finalizada |

---

## 9. Automatizaciones

Las Automatizaciones permiten ejecutar acciones automáticas cuando ocurre un evento específico.

### Crear una automatización

1. Haz clic en **"+ New Automation"**
2. Asigna un nombre descriptivo
3. Selecciona el **disparador (trigger)**: nuevo lead, trato ganado, mensaje recibido, etc.
4. Define las **acciones**: enviar email, mover trato, asignar agente, etc.
5. Activa o desactiva la automatización con el interruptor

### Ejemplos de automatizaciones útiles

- Cuando se crea un nuevo lead → enviar email de bienvenida automáticamente
- Cuando un trato se mueve a "Negociación" → notificar al gerente
- Cuando un cliente no responde en 48h → crear tarea de seguimiento

---

## 10. Agentes de IA

Los Agentes de IA son asistentes virtuales que pueden responder mensajes, calificar leads y ejecutar tareas sin intervención humana.

### Configurar un agente

1. Haz clic en **"+ New Agent"**
2. Asigna nombre, descripción y tipo de agente
3. Conecta el agente a la Base de Conocimiento para que tenga contexto sobre tu negocio
4. Activa el agente cuando esté listo

### Capacidades de los agentes

- Responder preguntas frecuentes de clientes
- Calificar leads según criterios definidos
- Escalar conversaciones a un humano cuando sea necesario
- Generar respuestas sugeridas en la Bandeja de entrada

---

## 11. Base de conocimiento

La Base de Conocimiento es la "memoria" de tus agentes de IA. Contiene artículos, documentos y respuestas que los agentes usan para responder preguntas.

### Agregar un artículo

1. Haz clic en **"+ New Article"**
2. Escribe el título y el contenido
3. Selecciona la categoría
4. Guarda el artículo

### Recomendaciones

- Crea artículos con preguntas frecuentes de tus clientes
- Incluye información sobre precios, productos y políticas de la empresa
- Mantén los artículos actualizados para que el agente tenga información correcta

---

## 12. Análisis y reportes

La sección de Análisis ofrece gráficos y métricas detalladas sobre el rendimiento de tu equipo y tus ventas.

### Métricas disponibles

- **Conversaciones por canal** — distribución de mensajes por fuente
- **Tasa de resolución** — porcentaje de conversaciones resueltas
- **Tiempo de respuesta promedio** — rapidez de atención
- **Ingresos por período** — comparativa mensual y anual
- **Rendimiento por agente** — quién cierra más tratos y responde más rápido

### Filtros

Puedes filtrar todos los reportes por período de tiempo: última semana, mes, trimestre o año.

---

## 13. Gestión de usuarios (Administradores)

Esta sección es exclusiva para usuarios con rol de **Administrador**.

### Acceder

- En el menú lateral verás el ícono de escudo **"User Management"**
- Solo aparece visible para administradores

### Funciones disponibles

#### Ver todos los usuarios
La tabla muestra: foto, nombre, email, rol actual, fecha de registro y acciones.

#### Cambiar el rol de un usuario
1. En la columna **"Role"** de la fila del usuario, haz clic en el selector desplegable
2. Elige entre **Administrator** o **User**
3. El cambio se aplica inmediatamente

#### Eliminar un usuario
1. Haz clic en el ícono de papelera en la fila del usuario
2. Confirma la acción en el diálogo que aparece
3. El usuario perderá el acceso de forma inmediata

**Restricciones de seguridad:**
- No puedes eliminar tu propia cuenta
- No puedes eliminar al último administrador del sistema
- No puedes cambiar tu propio rol

---

## 14. Configuración de cuenta

Accede a la configuración haciendo clic en tu **foto de perfil** o en el ícono de configuración en el menú lateral.

### Pestaña: Perfil

- **Foto de perfil** — pasa el cursor sobre tu foto y haz clic en el ícono de cámara para cambiarla. Pega la URL de cualquier imagen (debe empezar con https://)
- **Nombre y email** — información sincronizada con tu cuenta de Replit
- **Rol** — muestra si eres Administrador o Usuario

### Pestaña: Apariencia

- **Tema** — elige entre modo **Oscuro** (predeterminado) o **Claro**
- **Idioma** — cambia entre **English** y **Español**

### Pestaña: Notificaciones

Activa o desactiva qué notificaciones deseas recibir:
- Notificaciones por email
- Alertas push del navegador
- Actualizaciones de tratos
- Nuevos leads asignados
- Reportes de automatizaciones
- Resumen semanal

### Pestaña: Seguridad

Información sobre la seguridad de tu cuenta:
- La plataforma usa autenticación **OpenID Connect + PKCE** (el estándar más seguro)
- La autenticación multifactor está activada a través de Replit
- Puedes cerrar sesión desde el botón **"Log out"** en la barra lateral

---

## 15. Preguntas frecuentes

**¿Puedo usar mi cuenta de Google para entrar?**
Sí. El botón "Continue with Google" te permite iniciar sesión con tu cuenta de Google a través de Replit de forma segura.

**¿Cómo agrego más usuarios al equipo?**
Los nuevos miembros deben registrarse ellos mismos accediendo a la URL de la plataforma y creando su cuenta. Una vez registrados, aparecerán en el panel de Gestión de Usuarios y el administrador podrá asignarles el rol correspondiente.

**¿Puedo cambiar mi foto de perfil?**
Sí. Ve a Configuración → Perfil, pasa el cursor sobre tu foto y haz clic en el ícono de cámara. Pega la URL de la imagen que desees usar.

**¿Qué pasa si pierdo mi acceso?**
Contacta al administrador de tu organización. Si eres el único administrador, puedes recuperar acceso volviendo a iniciar sesión con tu cuenta de Replit.

**¿Los datos están seguros?**
Sí. La plataforma utiliza PostgreSQL como base de datos, comunicación encriptada con SSL de 256 bits, y autenticación segura OIDC. Cumple con estándares SOC 2 Type II y GDPR.

**¿El agente de IA responde solo?**
Solo si está activado y configurado. Por defecto, el agente genera respuestas sugeridas que el agente humano puede revisar y enviar con un clic.

---

*OmniFlow AI · Plataforma CRM de automatización omnicanal · support@omniflow.ai*
