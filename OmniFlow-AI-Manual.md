# OmniFlow AI — Manual de Usuario
**Versión 1.0 | CRM de Automatización Inteligente**

---

## Índice

1. [¿Qué es OmniFlow AI?](#1-qué-es-omniflow-ai)
2. [Acceso y Login](#2-acceso-y-login)
3. [Dashboard](#3-dashboard)
4. [Contactos](#4-contactos)
5. [Leads](#5-leads)
6. [Pipeline de Ventas](#6-pipeline-de-ventas)
7. [Inbox Omnicanal](#7-inbox-omnicanal)
8. [Campañas](#8-campañas)
9. [Automatizaciones](#9-automatizaciones)
10. [Agentes IA](#10-agentes-ia)
11. [Base de Conocimiento](#11-base-de-conocimiento)
12. [Analítica](#12-analítica)
13. [Inteligencia de Conversaciones](#13-inteligencia-de-conversaciones)
14. [Configuración de Canales](#14-configuración-de-canales)
15. [Facturación y Planes](#15-facturación-y-planes)
16. [Panel de Administración](#16-panel-de-administración)
17. [Preguntas Frecuentes](#17-preguntas-frecuentes)

---

## 1. ¿Qué es OmniFlow AI?

OmniFlow AI es una plataforma CRM de automatización inteligente diseñada para empresas que quieren gestionar sus contactos, ventas y comunicaciones desde un único lugar, potenciado con Inteligencia Artificial.

### Qué podés hacer con OmniFlow AI:
- **Centralizar** todos tus contactos, leads y clientes en una base de datos unificada
- **Automatizar** procesos repetitivos de ventas y atención al cliente
- **Comunicarte** por WhatsApp, Email, Instagram, Telegram y más desde un único inbox
- **Crear agentes IA** que atienden clientes automáticamente 24/7
- **Visualizar el pipeline** de ventas con tablero Kanban arrastrando deals
- **Lanzar campañas** de email y WhatsApp con métricas en tiempo real
- **Analizar** el rendimiento de tu equipo y tus conversaciones

---

## 2. Acceso y Login

### Crear cuenta
1. Ingresá a `https://elite-architect.replit.app`
2. Hacé clic en **"Create account"**
3. Completá tu nombre, email y contraseña (mínimo 8 caracteres)
4. También podés ingresar con **Google** usando el botón "Continue with Google"

### Iniciar sesión
- Usá tu email y contraseña registrados
- O hacé clic en **"Continue with Google"** si te registraste con esa opción

### Recuperar contraseña
1. En el login, hacé clic en **"¿Olvidaste tu contraseña?"**
2. Ingresá tu email
3. Recibirás un link para resetear la contraseña (válido 1 hora)

---

## 3. Dashboard

El Dashboard es la pantalla principal que ves al entrar. Muestra un resumen ejecutivo de toda tu operación.

### Secciones del Dashboard:

**Métricas principales (fila superior)**
- **Contactos totales**: Cuántas personas hay en tu base de datos
- **Leads activos**: Leads en proceso de calificación
- **Deals en pipeline**: Oportunidades de venta abiertas
- **Valor del pipeline**: Suma en dinero de todos los deals activos

**Actividad reciente**
- Últimos contactos creados
- Conversaciones recientes del inbox
- Deals movidos de etapa

**Gráficos de rendimiento**
- Tendencia de leads por semana
- Tasa de conversión del pipeline
- Actividad de campañas

> **Tip**: El Dashboard se actualiza en tiempo real. Cualquier cambio que haga tu equipo aparece instantáneamente.

---

## 4. Contactos

Los contactos son las personas con las que tu empresa se comunica: clientes, prospectos, leads calificados, etc.

### Crear un contacto
1. Ir a **Contactos** en el menú lateral
2. Clic en **"Nuevo Contacto"**
3. Completar los campos:
   - **Nombre y Apellido** (obligatorio)
   - **Email** (obligatorio)
   - **Teléfono** (opcional)
   - **Empresa** y **Cargo**
   - **Canal principal** (WhatsApp, Email, Instagram, etc.) — obligatorio
   - **Etiquetas** para segmentar
4. Clic en **"Guardar"**

### Buscar y filtrar contactos
- **Barra de búsqueda**: Buscá por nombre, email o empresa
- **Filtro por canal**: WhatsApp, Email, Instagram, etc.
- **Filtro por estado**: Activo, Inactivo, Bloqueado

### Editar un contacto
1. Hacer clic en el contacto en la lista
2. Se abre el panel lateral con todos los datos
3. Clic en el ícono de lápiz ✏️ para editar
4. Guardar cambios

### Eliminar un contacto
1. Abrir el contacto
2. Clic en el ícono de papelera 🗑️
3. Confirmar la eliminación

### Exportar contactos
- Usá el botón **"Exportar CSV"** para descargar toda la base de datos

---

## 5. Leads

Los leads son prospectos que mostraron interés en tu producto o servicio y están en proceso de calificación.

### Sistema de scoring (puntuación)
Cada lead tiene un **score del 0 al 100** que indica su nivel de interés:

| Score | Categoría | Acción recomendada |
|-------|-----------|-------------------|
| 70-100 | 🔥 Lead caliente | Contactar inmediatamente |
| 40-69 | 🟡 Lead tibio | Nutrir con campaña |
| 0-39 | 🔵 Lead frío | Automatizar seguimiento |

### Estados de un lead
- **Nuevo**: Recién ingresado al sistema
- **Calificado**: Confirmado como potencial cliente
- **No calificado**: Descartado
- **En nutrición**: Recibiendo contenido educativo
- **Convertido**: Se convirtió en cliente (deal creado)
- **Perdido**: No avanzó

### Crear un lead
1. Ir a **Leads** > **Nuevo Lead**
2. Seleccionar el contacto asociado (debe existir en Contactos)
3. Ingresar la **fuente** del lead (web, referido, campaña, etc.)
4. Asignar un **score inicial**
5. Agregar notas sobre el contexto

### Intención del lead
Cada lead tiene una intención que indica su urgencia:
- **Hot (Caliente)**: Listo para comprar
- **Warm (Tibio)**: Interesado pero no urgente
- **Cold (Frío)**: Explorando opciones

---

## 6. Pipeline de Ventas

El Pipeline es el tablero Kanban donde gestionás tus oportunidades de venta. Es la herramienta central del equipo comercial.

### Los 3 pipelines disponibles:

**1. Main Sales Pipeline** (ventas principales)
- Prospección → Calificación → Propuesta → Negociación → Cerrado Ganado/Perdido

**2. Customer Success** (post-venta)
- Onboarding → Setup Inicial → Primer Valor → Adopción Plena → Expansión

**3. Inbound Marketing** (marketing digital)
- Visitante → Lead → MQL → SQL → Oportunidad → Cliente

### Crear un Deal
1. Ir a **Pipeline**
2. Clic en **"Nuevo Deal"**
3. Completar:
   - **Título** del deal (ej: "Implementación CRM - Empresa XYZ")
   - **Valor** en dinero
   - **Contacto** asociado
   - **Etapa** inicial
   - **Probabilidad** de cierre (%)
   - **Fecha esperada de cierre**
4. Clic en **"Crear Deal"**

### Mover un Deal entre etapas
**Opción 1 — Arrastrar y soltar**: Tomá la tarjeta del deal y arrastrala a la columna de la nueva etapa.

**Opción 2 — Panel de edición**: Hacé clic en el deal, luego cambiá la etapa desde el dropdown.

### Información de cada Deal
Al hacer clic en un deal podés ver y editar:
- Datos del deal (valor, probabilidad, fecha)
- Contacto asignado
- Notas y descripción
- Etiquetas
- Botones: Marcar como Ganado 🏆 o Perdido ❌

### Métricas del Pipeline
En la parte superior del pipeline podés ver:
- **Valor total** del pipeline activo
- **Cantidad de deals** por etapa
- **Deals por vencer** (próximos 7 días)

---

## 7. Inbox Omnicanal

El Inbox centraliza TODAS las conversaciones de todos tus canales en un único lugar: WhatsApp, Email, Instagram, Telegram, Facebook, SMS y Webchat.

### Cómo funciona
Cuando alguien te escribe por cualquier canal configurado, el mensaje aparece automáticamente en el Inbox. No necesitás revisar varias apps.

### Columnas del Inbox
- **Sin asignar**: Conversaciones nuevas sin agente asignado
- **Mis conversaciones**: Las que te asignaron a vos
- **Todo el equipo**: Vista completa de todos los agentes

### Responder a un mensaje
1. Clic en la conversación
2. Escribí tu respuesta en el campo de texto
3. Enter o clic en el botón de envío

### Asignar a un agente IA
Si tenés un Agente IA configurado para ese canal, podés activarlo desde la conversación para que responda automáticamente.

### Estados de conversación
- **Abierta**: En curso
- **En espera**: Esperando respuesta del cliente
- **Resuelta**: Finalizada

---

## 8. Campañas

Las campañas permiten enviar comunicaciones masivas o segmentadas a tus contactos.

### Tipos de campaña
- **Email**: Newsletters, promociones, seguimientos
- **WhatsApp**: Mensajes de texto o templates aprobados
- **SMS**: Mensajes de texto cortos
- **Drip**: Secuencia de emails automatizados
- **Push**: Notificaciones push

### Crear una campaña
1. Ir a **Campañas** > **Nueva Campaña**
2. Elegir el **tipo** de campaña
3. Completar:
   - **Nombre** de la campaña (interno)
   - **Asunto** (para emails)
   - **Contenido** del mensaje
   - Podés usar variables dinámicas: `{first_name}`, `{email}`, `{company}`
4. Definir la **audiencia** (todos o segmentada)
5. Elegir **envío inmediato** o programar fecha/hora
6. Clic en **"Crear Campaña"**

### Métricas de campaña
Después del envío podés ver:
- **Open Rate**: % de personas que abrieron el mensaje
- **Click Rate**: % que hicieron clic en links
- **Conversion Rate**: % que completaron la acción deseada
- **Enviados vs. Rebotes**

> **Buena práctica**: Enviar emails entre martes y jueves, a las 10-11hs, maximiza la tasa de apertura.

---

## 9. Automatizaciones

Las automatizaciones son flujos visuales que ejecutan acciones automáticamente cuando ocurre un evento. Es como tener un asistente que trabaja 24/7.

### Editor visual de flujos
El editor funciona con un sistema de **nodos** que se conectan entre sí:

**Tipos de nodos:**

| Tipo | Color | Función |
|------|-------|---------|
| Disparador (Trigger) | Índigo | Inicia el flujo cuando algo ocurre |
| Condición | Naranja | Toma decisiones (si/no) |
| Acción | Varios | Ejecuta algo (email, notificación, etc.) |
| Espera | Gris | Pausa el flujo X tiempo |
| Respuesta IA | Violeta | GPT-4o responde automáticamente |

### Disparadores disponibles
- **Nuevo Contacto**: Se activó cuando se crea un contacto
- **Nuevo Lead**: Cuando entra un lead al sistema
- **Deal Actualizado**: Cuando un deal cambia de etapa
- **Nuevo Mensaje**: Cuando llega un mensaje al inbox
- **Programado**: En una fecha/hora específica
- **Formulario**: Cuando alguien envía un formulario

### Acciones disponibles
- **Enviar Email**: Email personalizado con variables
- **Enviar WhatsApp**: Mensaje por WhatsApp
- **Notificar Equipo**: Alerta interna
- **Agregar Etiqueta**: Etiqueta al contacto
- **Respuesta IA**: Responde con GPT-4o
- **Actualizar Campo**: Modifica datos del contacto
- **Crear Deal**: Abre una oportunidad automáticamente

### Crear una automatización
1. Ir a **Automatizaciones** > **Nueva Automatización**
2. Dale un nombre descriptivo
3. En el editor visual:
   - **Arrastrá** un nodo Disparador desde el panel izquierdo al canvas
   - **Arrastrá** los nodos de acción/condición
   - **Conectá** los nodos arrastrando desde el punto de salida al punto de entrada
4. **Configurá** cada nodo haciendo clic en él (panel derecho)
5. Clic en **"Guardar"**
6. Activá la automatización con el switch de estado

### Automatizaciones precargadas
El sistema viene con 8 automatizaciones listas para usar:
1. **Lead Qualification Flow** — Calificación automática de leads
2. **Meeting Scheduler Bot** — Agenda reuniones automáticamente
3. **Win-Back Campaign** — Recupera clientes perdidos
4. **Welcome New Leads** — Bienvenida a nuevos leads
5. **Bienvenida a nuevos contactos** — Email de bienvenida
6. **Notificación lead caliente** — Alerta cuando score > 70
7. **Seguimiento a propuestas sin respuesta** — Recordatorio a los 3 días
8. **Recuperar leads inactivos** — Reactivación semanal

---

## 10. Agentes IA

Los Agentes IA son asistentes virtuales que atienden conversaciones automáticamente usando GPT-4o. Pueden calificar leads, agendar reuniones, recomendar productos y más.

### Agentes precargados

**Aria - Sales Assistant** *(activo)*
- Especialista en ventas y calificación de leads
- Canales: WhatsApp, Email, Webchat, Instagram
- Capacidades: Calificar, recomendar productos, detectar intención, agendar

**Max - Support Agent** *(activo)*
- Soporte técnico 24/7
- Canales: Email, Telegram, Webchat
- Capacidades: Responder consultas, escalar a humanos cuando es necesario

**Luna - Scheduler** *(activo)*
- Agendamiento y gestión de calendario
- Canales: WhatsApp, Email
- Capacidades: Agendar reuniones, coordinar disponibilidad

### Crear un Agente IA nuevo
1. Ir a **Agentes IA** > **Nuevo Agente**
2. Completar:
   - **Nombre**: Dale un nombre descriptivo (ej: "Sofia - E-commerce")
   - **Descripción**: Qué hace el agente (texto corto)
   - **Persona / Prompt del sistema**: Define la personalidad, tono y contexto del agente. Mientras más detallado, mejor responderá. Mínimo 20 caracteres.
   - **Capacidades**: Seleccioná haciendo clic en los botones (pueden ser múltiples):
     - Answer Leads, Qualify Prospects, Schedule Meetings
     - Recommend Products, Detect Intent, Escalate to Human
   - **Canales**: Los canales donde operará el agente
3. Clic en **"Crear Agente"**

### Métricas de cada agente
Cada tarjeta muestra:
- **Conversaciones manejadas**: Total histórico
- **Tasa de éxito**: % de conversaciones resueltas satisfactoriamente
- Indicador **EST** (estimado) o **REAL** (calculado con datos reales)

Para recalcular con datos reales, hacé clic en **"Recalcular métricas"**.

### Cambiar estado del agente
Hacé clic en el badge de estado de la tarjeta para ciclarlo:
- **Activo** → **Inactivo** → **Entrenando** → **Activo**

---

## 11. Base de Conocimiento

La Base de Conocimiento es la "memoria" de tus agentes IA. Contiene artículos, FAQs, políticas y scripts que los agentes usan para responder correctamente.

### Artículos precargados (17 disponibles)

**FAQs**:
- Planes y Precios de OmniFlow AI
- Preguntas frecuentes de Facturación
- Product Pricing FAQ

**Producto**:
- Como conectar WhatsApp Business API
- Crear y configurar un Agente IA
- Como usar el Pipeline de Ventas
- Integraciones disponibles
- Campañas de Email Marketing
- WhatsApp Integration Guide

**Scripts de Ventas**:
- Script de Ventas - Demo del Producto
- Sistema de Scoring de Leads
- Respuestas automáticas para Soporte
- Sales Script - Initial Outreach

**Políticas**:
- Política de Privacidad y Datos
- Términos y Condiciones
- Refund Policy
- AI Agent Best Practices

### Agregar un artículo
1. Ir a **Knowledge** > **Agregar entrada**
2. Completar:
   - **Título**: Descriptivo y claro
   - **Categoría**: FAQ, Producto, Política, Script de ventas, Documento
   - **Contenido**: El texto completo del artículo
   - **Etiquetas**: Palabras clave separadas por coma
3. Clic en **"Agregar a la base de conocimiento"**

### Editar o eliminar un artículo
- En la grilla de artículos, al pasar el mouse aparecen los íconos de ✏️ editar y 🗑️ eliminar
- También podés hacer clic en el artículo y desde ahí editar o eliminar

### Buscar en la base de conocimiento
- Usá la **barra de búsqueda** para filtrar por título, contenido o etiquetas
- Filtrá por **categoría** con el dropdown

---

## 12. Analítica

La sección de Analítica muestra reportes detallados sobre el rendimiento de tu operación.

### Sección Dashboard analítico
- Resumen de métricas clave del período
- Comparación con período anterior
- Tendencias en gráficos de línea

### Sección Pipeline
- Análisis del embudo de ventas
- Valor por etapa
- Deals ganados vs. perdidos
- Tiempo promedio en cada etapa

### Sección Pronóstico (Forecast)
- Proyección de ingresos del mes/trimestre
- Deals con mayor probabilidad de cerrar
- Pipeline ponderado (valor × probabilidad)

### Sección Funnel
- Visualización del embudo completo
- Tasa de conversión entre etapas
- Principales puntos de pérdida

### Sección Conversaciones
- Volumen de mensajes por canal
- Tiempo promedio de respuesta
- Conversaciones atendidas por agentes IA vs. humanos
- Satisfacción del cliente

---

## 13. Inteligencia de Conversaciones

Esta sección usa IA para analizar el contenido de las conversaciones y extraer insights valiosos.

### Qué analiza
- **Sentimiento**: Si las conversaciones son positivas, neutras o negativas
- **Temas recurrentes**: De qué hablan más los clientes
- **Palabras clave**: Términos que más se mencionan
- **Oportunidades de mejora**: Puntos débiles en la atención

### Cómo usarlo
1. Ir a **Inteligencia** en el menú lateral
2. Ver el resumen de insights
3. Filtrar por período, canal o agente
4. Usar los insights para mejorar scripts y capacitar al equipo

---

## 14. Configuración de Canales

Conectá tus canales de comunicación para que todos los mensajes lleguen al Inbox de OmniFlow.

### Canales disponibles
- **WhatsApp Business**: Requiere cuenta Meta Business verificada
- **Email (Gmail/Outlook)**: Conexión via IMAP/SMTP
- **Instagram**: Via API de Meta
- **Facebook Messenger**: Via página de Facebook
- **Telegram**: Via Bot Token
- **SMS**: Via proveedor configurado
- **Webchat**: Widget embebible en tu web

### Cómo conectar WhatsApp
1. Ir a **Configuración > Canales**
2. Seleccionar **WhatsApp**
3. Ingresar tu **Phone Number ID** de Meta
4. Ingresar el **Access Token** de Meta
5. Configurar el **Webhook URL** en Meta Business Manager
6. Guardar y probar la conexión

### Cómo conectar Email
1. Ir a **Configuración > Canales > Email**
2. Ingresar:
   - Servidor IMAP y puerto
   - Tu email y contraseña de aplicación
3. OmniFlow comenzará a sincronizar los emails entrantes

---

## 15. Facturación y Planes

### Planes disponibles

| Plan | Precio | Contactos | Agentes IA | Miembros |
|------|--------|-----------|------------|---------|
| **Gratis** | $0/mes | 100 | 1 | 1 |
| **Starter** | $29/mes | 1.000 | 3 | 5 |
| **Pro** | $79/mes | 10.000 | 10 | 25 |
| **Enterprise** | A consultar | Ilimitado | 99 | Ilimitado |

### Actualizar tu plan
1. Ir a **Facturación** en el menú lateral
2. Ver el plan actual y el uso
3. Clic en **"Upgrade Plan"** en el botón superior
4. Seleccionar el nuevo plan
5. Ingresar datos de pago (Stripe)

### Ver historial de pagos
En **Facturación** podés ver todos los comprobantes emitidos y descargarlos.

### Cancelar suscripción
1. Ir a **Facturación** > **Cancelar suscripción**
2. Confirmar la cancelación
3. La cuenta permanece activa hasta el fin del período pago

---

## 16. Panel de Administración

El Panel de Administración es exclusivo para el operador de la plataforma (dueño del SaaS). Solo es visible para usuarios con rol **Admin**.

### Clientes del Servicio (`/admin/clients`)
Muestra todos los workspaces registrados en la plataforma.

**Por cada cliente podés ver:**
- Nombre y email del owner
- Plan activo y estado
- Barras de uso: contactos, agentes IA, miembros del equipo
- Fecha de registro

**Acciones disponibles:**
- **Ver datos** → Abre el detalle completo del workspace (contactos, deals, leads, campañas, agentes)
- **Cambiar plan** → Actualiza el plan del cliente manualmente
- **Eliminar workspace** → Borra el workspace (no aplicable al principal)

### Detalle de Workspace (`/admin/workspace/:id`)
Al hacer clic en "Ver datos" de un cliente, accedés a:

| Tab | Contenido |
|-----|-----------|
| Contactos | Tabla con nombre, email, empresa, canal, estado |
| Deals | Tabla con título, etapa, valor, probabilidad |
| Leads | Tabla con fuente, estado, score |
| Campañas | Tabla con nombre, tipo, estado, métricas |
| Agentes IA | Cards con persona, capacidades, tasa de éxito |

### Equipo (`/admin/users`)
Gestión del equipo interno de OmniFlow AI:
- Ver todos los miembros
- Cambiar roles (admin / usuario)
- Agregar o eliminar miembros

---

## 17. Preguntas Frecuentes

**¿Puedo usar OmniFlow gratis?**
Sí. El plan Gratis no tiene límite de tiempo e incluye 100 contactos, 1 agente IA y 1 miembro del equipo.

**¿Mis datos están seguros?**
Sí. Todos los datos están encriptados en tránsito (TLS 1.3) y en reposo (AES-256). Cumplimos con GDPR.

**¿Puedo exportar mis contactos?**
Sí, desde la página de Contactos hay un botón de exportar CSV con todos los datos.

**¿Los agentes IA responden en tiempo real?**
Sí. Los agentes IA responden en segundos usando GPT-4o. Podés configurar en qué canales operan.

**¿Puedo conectar mi WhatsApp personal?**
No. OmniFlow requiere **WhatsApp Business API** (cuenta verificada por Meta). No es compatible con WhatsApp personal.

**¿Qué pasa si supero el límite de contactos?**
No podrás agregar nuevos contactos hasta que actualices tu plan o elimines contactos existentes.

**¿Puedo tener múltiples pipelines?**
Sí. OmniFlow incluye 3 pipelines predeterminados y podés crear los que necesites.

**¿Los cambios se ven en tiempo real para todo el equipo?**
Sí. OmniFlow usa WebSockets para sincronización en tiempo real entre todos los usuarios del workspace.

**¿Cómo contacto soporte?**
Enviá un email a soporte con tu workspace ID o usá el chat de soporte disponible en la plataforma.

---

*OmniFlow AI — La plataforma CRM de nueva generación*
*Versión 1.0 | 2026 | https://elite-architect.replit.app*
