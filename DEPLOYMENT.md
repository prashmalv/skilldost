# SkillDost — Azure Deployment Guide

This guide walks through deploying SkillDost to Azure using:
- **Azure App Service** (Web App for Containers) — runs the Next.js app
- **Azure Container Registry (ACR)** — stores Docker images
- **Azure Database for PostgreSQL Flexible Server** — the database
- **Azure Blob Storage** — stores SCORM packages and extracted content
- **GitHub Actions** — CI/CD pipeline

---

## Prerequisites

- Azure CLI installed: `brew install azure-cli`
- Docker installed
- Azure subscription
- GitHub repository with this code

---

## Step 1: Login to Azure

```bash
az login
az account set --subscription "YOUR_SUBSCRIPTION_ID"
```

---

## Step 2: Create Resource Group

```bash
az group create \
  --name skilldost-rg \
  --location eastus
```

---

## Step 3: Create Azure Container Registry

```bash
az acr create \
  --resource-group skilldost-rg \
  --name skilldostacr \
  --sku Basic \
  --admin-enabled true
```

Get credentials:
```bash
az acr credential show --name skilldostacr
# Note: username and password for GitHub secrets
```

---

## Step 4: Create PostgreSQL Database

```bash
az postgres flexible-server create \
  --resource-group skilldost-rg \
  --name skilldost-db \
  --location eastus \
  --admin-user skilldostadmin \
  --admin-password "YOUR_STRONG_PASSWORD" \
  --sku-name Standard_B1ms \
  --tier Burstable \
  --storage-size 32 \
  --version 15
```

Create the database:
```bash
az postgres flexible-server db create \
  --resource-group skilldost-rg \
  --server-name skilldost-db \
  --database-name skilldost
```

Allow Azure services to connect:
```bash
az postgres flexible-server firewall-rule create \
  --resource-group skilldost-rg \
  --name skilldost-db \
  --rule-name AllowAzureServices \
  --start-ip-address 0.0.0.0 \
  --end-ip-address 0.0.0.0
```

**Connection string format:**
```
postgresql://skilldostadmin:YOUR_PASSWORD@skilldost-db.postgres.database.azure.com:5432/skilldost?sslmode=require
```

---

## Step 5: Create Azure Blob Storage

```bash
az storage account create \
  --name skilldoststorage \
  --resource-group skilldost-rg \
  --location eastus \
  --sku Standard_LRS \
  --allow-blob-public-access true
```

Get the storage key:
```bash
az storage account keys list \
  --account-name skilldoststorage \
  --resource-group skilldost-rg \
  --query '[0].value' -o tsv
```

Create the SCORM content container:
```bash
az storage container create \
  --name scorm-content \
  --account-name skilldoststorage \
  --public-access blob
```

---

## Step 6: Create Azure App Service

```bash
# Create App Service Plan
az appservice plan create \
  --name skilldost-plan \
  --resource-group skilldost-rg \
  --is-linux \
  --sku B2

# Create Web App for Containers
az webapp create \
  --resource-group skilldost-rg \
  --plan skilldost-plan \
  --name skilldost-app \
  --deployment-container-image-name skilldostacr.azurecr.io/skilldost:latest
```

Configure the web app to pull from ACR:
```bash
az webapp config container set \
  --resource-group skilldost-rg \
  --name skilldost-app \
  --docker-custom-image-name skilldostacr.azurecr.io/skilldost:latest \
  --docker-registry-server-url https://skilldostacr.azurecr.io \
  --docker-registry-server-user skilldostacr \
  --docker-registry-server-password "ACR_PASSWORD"
```

---

## Step 7: Set Environment Variables on App Service

```bash
az webapp config appsettings set \
  --resource-group skilldost-rg \
  --name skilldost-app \
  --settings \
    DATABASE_URL="postgresql://skilldostadmin:PASSWORD@skilldost-db.postgres.database.azure.com:5432/skilldost?sslmode=require" \
    NEXTAUTH_SECRET="$(openssl rand -base64 32)" \
    NEXTAUTH_URL="https://skilldost-app.azurewebsites.net" \
    AZURE_STORAGE_ACCOUNT_NAME="skilldoststorage" \
    AZURE_STORAGE_ACCOUNT_KEY="YOUR_STORAGE_KEY" \
    AZURE_STORAGE_CONTAINER_NAME="scorm-content" \
    NODE_ENV="production"
```

---

## Step 8: Set Up GitHub Actions Secrets

In your GitHub repository → Settings → Secrets → Actions, add:

| Secret | Value |
|--------|-------|
| `AZURE_CREDENTIALS` | Output of `az ad sp create-for-rbac` (see below) |
| `ACR_NAME` | `skilldostacr` |
| `ACR_LOGIN_SERVER` | `skilldostacr.azurecr.io` |
| `AZURE_WEBAPP_NAME` | `skilldost-app` |

Create the service principal for GitHub Actions:
```bash
az ad sp create-for-rbac \
  --name "skilldost-github-actions" \
  --role contributor \
  --scopes /subscriptions/YOUR_SUBSCRIPTION_ID/resourceGroups/skilldost-rg \
  --sdk-auth
```

Copy the JSON output as the `AZURE_CREDENTIALS` secret.

---

## Step 9: Create Admin User

After first deployment, create the admin user via the database:

```bash
# Connect to PostgreSQL and run:
# Or use npx prisma studio after running: DATABASE_URL="..." npx prisma studio

# The app auto-creates users as role=USER.
# To make a user admin, update their role in the DB:
# UPDATE "User" SET role='ADMIN' WHERE email='admin@yourdomain.com';
```

Or use the seed script (create `prisma/seed.ts`):
```typescript
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const admin = await prisma.user.upsert({
    where: { email: 'admin@skilldost.com' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@skilldost.com',
      password: await bcrypt.hash('Admin@123', 12),
      role: 'ADMIN',
    },
  })
  console.log('Admin created:', admin.email)
}

main().finally(() => prisma.$disconnect())
```

Run: `DATABASE_URL="..." npx ts-node prisma/seed.ts`

---

## Step 10: Deploy

Push to `main` branch — GitHub Actions will:
1. Build the Docker image
2. Push to Azure Container Registry
3. Deploy to Azure App Service
4. Container startup runs `prisma migrate deploy` + starts Next.js

**App URL:** `https://skilldost-app.azurewebsites.net`

---

## Local Development

```bash
# 1. Copy env file
cp .env.example .env.local
# Edit .env.local with your values

# 2. Run database migrations
npx prisma migrate dev

# 3. Generate Prisma client
npx prisma generate

# 4. Start dev server
npm run dev
```

---

## Architecture Overview

```
GitHub (push to main)
    ↓
GitHub Actions
    ↓ docker build + push
Azure Container Registry
    ↓ pull image
Azure App Service (Web App for Containers)
    ↓ reads/writes
Azure Database for PostgreSQL
    ↓ SCORM files
Azure Blob Storage
```

---

## SCORM Upload Flow

1. Admin creates a course (title, description, category)
2. Admin uploads a SCORM ZIP file
3. Server extracts the ZIP and uploads each file to Azure Blob Storage under `courses/{courseId}/content/`
4. The SCORM entry point URL (index.html) is stored in the database
5. Admin publishes the course
6. Users enroll and launch the course in an iframe SCORM player
7. Progress (completion status, score, location) is saved to the database
