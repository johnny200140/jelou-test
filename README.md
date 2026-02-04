# Jelou - Prueba Técnica

Este proyecto implementa un patrón de orquestación de microservicios utilizando **AWS Lambda** (Serverless) como orquestador y dos microservicios locales (**Customers** y **Orders**) integrados mediante túneles.

## 🚀 Estructura del Proyecto

* `/customers-api`: Microservicio de clientes (Express + Docker).
* `/orders-api`: Microservicio de órdenes (Express + Docker).
* `/lambda-orchestrator`: Orquestador Serverless (AWS Lambda).
* **📂 /postman**: Contiene la colección JSON lista para importar con las variables de entorno.

---

## 🛠️ Requisitos Previos

1.  **Docker & Docker Compose**: Para las bases de datos y APIs locales.
2.  **Node.js (v18+)**: Entorno de ejecución.
3.  **Serverless Framework**: `npm install -g serverless`.
4.  **Ngrok**: Para exponer los servicios locales a la nube.
5.  **AWS CLI**: Configurado con credenciales válidas.

``` bash
   # 1. Clonar el repositorio
    git clone https://github.com/johnny200140/jelou-test.git
    cd jelou-test

    # 2. Instalar herramientas globales (si no las tienes)
    npm install -g serverless ngrok

    # 3. Instalar dependencias en cada microservicio y el orquestador
    # Este comando recorre las carpetas e instala todo de una vez
    for dir in customers-api orders-api lambda-orchestrator; do
    echo "📦 Instalando dependencias en $dir..."
    cd $dir && npm install && cd ..
    done

    # 4. Configurar Ngrok
    # Copia la plantilla y pon tu token de ngrok.com
    cp ngrok.yml.example ngrok.yml
    # Luego edita ngrok.yml con tu token real

    # 5. Configurar variables de entorno iniciales
    # Crea los .env basados en los ejemplos para que no olviden ninguna variable
    cp customers-api/.env.example customers-api/.env 2>/dev/null || echo "Check customers-api/.env"
    cp orders-api/.env.example orders-api/.env 2>/dev/null || echo "Check orders-api/.env"
    cp lambda-orchestrator/.env.example lambda-orchestrator/.env 2>/dev/null || echo "Check lambda-orchestrator/.env"

    echo "✅ Instalación completada. No olvides configurar tus URLs de Ngrok en los archivos .env" 
```

## ⚙️ Variables de Entorno (.env)

El sistema requiere la configuración de archivos `.env` en cada carpeta. Se incluyen archivos `.env.example` como referencia.

### 1. En `customers-api/` y `orders-api/`
| Variable | Descripción | Valor Ejemplo |
| :--- | :--- | :--- |
| `PORT` | Puerto donde corre el microservicio local. | `3001` (Customers) / `3002` (Orders) |
| `SERVICE_TOKEN` | Token de seguridad para validar peticiones. | `secret_token_123` |

### 2. En `lambda-orchestrator/`
| Variable | Descripción | Valor Ejemplo |
| :--- | :--- | :--- |
| `CUSTOMERS_API_URL` | URL pública (Ngrok) del servicio de clientes. | `https://cl-serv.ngrok-free.app` |
| `ORDERS_API_URL` | URL pública (Ngrok) del servicio de órdenes. | `https://or-serv.ngrok-free.app` |
| `SERVICE_TOKEN` | Token que coincida con el de los microservicios. | `secret_token_123` |
| `PORT` | Puerto para ejecución local (Serverless Offline). | `3003` |

---

## 💻 Configuración Local (Ambiente desde Cero)

### 1. Levantar Microservicios (Docker)

`docker-compose up -d`

### 2. Configurar ngrok
#### Ejecuta esto en la raíz del proyecto

`ngrok start --all --config ngrok.yml`

### 2. Levantar Orquestador
#### levantar el serverless offline

``` bash
    cd lambda-orchestrator
    npm run dev

```
#### levantar en aws

``` bash
    cd lambda-orchestrator
    npx serverless deploy
```
## 📨 Ejemplos de cURL

#### 1. Crear Orden (Vía Orquestador - Flujo Completo)
Este comando dispara la lógica en AWS, que consulta al microservicio de Customers y luego crea la orden en el de Orders.

```bash
curl --location 'https://<api-id>.execute-api.us-east-1.amazonaws.com/dev/orchestrator/order' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer YOUR_SERVICE_TOKEN_HERE' \
--data '{
  "customer_id": 1,
  "items": [
    { "product_id": 1, "qty": 2 }
  ],
  "idempotency_key": "unique-key-001",
  "correlation_id": "req-abc-123"
}'
```

## 📖 Documentación de las APIs (Swagger)

Cada microservicio cuenta con su propia documentación interactiva mediante **Swagger UI**. Esto permite visualizar los endpoints disponibles, los esquemas de datos y realizar pruebas directamente desde el navegador.

### Acceso a la Documentación:

* **Customers API:** [http://localhost:3001/api-docs](http://localhost:3001/api-docs)
* **Orders API:** [http://localhost:3002/api-docs](http://localhost:3002/api-docs)

> **Nota:** Para acceder a estas rutas, asegúrate de que los microservicios locales estén corriendo.

### Contenido en api-docs
1.  **Endpoints de consulta:** Detalles de parámetros y tipos de respuesta.
2.  **Modelos de datos:** Estructura de los objetos `Customer` y `Order`.
3.  **Seguridad:** Información sobre el uso del `SERVICE_TOKEN`.