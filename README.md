# steps for manual run

## if you use git bash, first paste:
export MSYS_NO_PATHCONV=1

## create 3 secrets for sensitive data if you dont already have them:
db_password

db_root_password

jwt_secret

(you can create .txt files and copy them into the secret)

## create 2 volumes if you dont already have them:
db-data (for db)

backend-logs (for app data i.e logs)

## create 1 network if you dont already have it:
delivery-net

## build images (replace with your dockerhub user):
podman build -t docker.io/seifeldinmahmoud/delivery-(db/back/front):version ./(folder which contains dockerfile)

## run the mysql image:
### (dont forget to swap in with your secret, dockerhub username and volume names):
podman run -d \
  --name mysql \
  --network delivery-net \
  -v db-data:/var/lib/mysql \
  --secret db_password \
  --secret db_root_password \
  -e MYSQL_DATABASE=delivery \
  -e MYSQL_USER=appuser \
  -e MYSQL_PASSWORD_FILE=/run/secrets/db_password \
  -e MYSQL_ROOT_PASSWORD_FILE=/run/secrets/db_root_password \
  docker.io/seifeldinmahmoud/delivery-mysql:1.0

## run the backend image:
### (dont forget to swap in with your secret, dockerhub username and volume names):
podman run -d \
  --name backend \
  --network delivery-net \
  -p 4000:4000 \
  -v backend-logs:/app/logs \
  --secret db_password \
  --secret jwt_secret \
  -e PORT=4000 \
  -e DB_HOST=mysql \
  -e DB_PORT=3306 \
  -e DB_NAME=delivery \
  -e DB_USERNAME=appuser \
  -e DB_DIALECT=mysql \
  -e DB_PASSWORD_FILE=/run/secrets/db_password \
  -e JWT_SECRET_FILE=/run/secrets/jwt_secret \
  -e JWT_EXPIRATION=1d \
  docker.io/seifeldinmahmoud/delivery-backend:1.0

## run the frontend image:
### (dont forget to swap in with your dockerhub username):
podman run -d \
  --name frontend \
  --network delivery-net \
  -p 8080:8080 \
  -e BACKEND_HOST=backend \
  -e BACKEND_PORT=4000 \
  docker.io/seifeldinmahmoud/delivery-frontend:1.0

# Openshift commands

## 1. Log In to OpenShift

Log in using the command provided by the OpenShift web console:

```powershell
oc login <your-openshift-login-command>
```

Select the project:

```powershell
oc project yousefessam-dev
```

Verify the current project:

```powershell
oc project
```

## 2. Create Secrets

Secrets keep passwords and other sensitive values separate from deployment configuration.

Create the MySQL Secret:

```powershell
oc create secret generic mysql-secrets --from-file=MYSQL_PASSWORD=./db_pass.txt --from-file=MYSQL_ROOT_PASSWORD=./root_db_pass.txt
```

Create the backend Secret:

```powershell
oc create secret generic backend-secrets --from-file=DB_PASSWORD=./db_pass.txt --from-file=JWT_SECRET=./jwt.txt
```

Verify the Secrets:

```powershell
oc get secrets
```

**Important:** Create each Secret only once. If it already exists, don't rerun the creation command unchanged. The backend must use the environment variable names `DB_PASSWORD` and `JWT_SECRET`, or the names must be adjusted to match the actual backend code.

## 3. Create Persistent Storage for MySQL

Check whether the PersistentVolumeClaim already exists:

```powershell
oc get pvc
```

If `mysql-pvc` does not exist, create it using the CLI:

```powershell
oc create pvc mysql-pvc --access-modes=ReadWriteOnce --storage=1Gi
```

Verify the PVC:

```powershell
oc get pvc mysql-pvc
```

The PVC stores MySQL data outside the container's writable layer so that data can persist when a Pod is recreated. The claim should eventually show a `Bound` status.

## 4. Deploy MySQL

Create the MySQL Deployment:

```powershell
oc create deployment mysql --image=docker.io/seifeldinmahmoud/delivery-mysql:1.0
```

Configure the database name and application user:

```powershell
oc set env deployment/mysql MYSQL_DATABASE=delivery MYSQL_USER=appuser
```

Load the passwords from the Secret:

```powershell
oc set env deployment/mysql --from=secret/mysql-secrets
```

Mount the PersistentVolumeClaim at MySQL's data directory:

```powershell
oc set volume deployment/mysql --add --name=mysql-storage --type=persistentVolumeClaim --claim-name=mysql-pvc --mount-path=/var/lib/mysql
```

Create the internal MySQL Service:

```powershell
oc expose deployment/mysql --port=3306 --name=mysql
```

The backend will use `mysql` as the database hostname.

## 5. Deploy the Backend

Create the backend Deployment:

```powershell
oc create deployment backend --image=docker.io/seifeldinmahmoud/delivery-backend:1.0 --replicas=3
```

Configure its environment variables:

```powershell
oc set env deployment/backend PORT=4000 DB_HOST=mysql DB_PORT=3306 DB_NAME=delivery DB_USERNAME=appuser DB_DIALECT=mysql JWT_EXPIRATION=1d
```

Load sensitive configuration from the backend Secret:

```powershell
oc set env deployment/backend --from=secret/backend-secrets
```

Create the internal backend Service:

```powershell
oc expose deployment/backend --port=4000 --name=backend
```

The backend connects to MySQL through the internal Service hostname `mysql`, using port `3306`.

## 6. Deploy the Frontend

Create the frontend Deployment:

```powershell
oc create deployment frontend --image=docker.io/seifeldinmahmoud/delivery-frontend:1.0 --replicas=3
```

Configure the backend hostname and port:

```powershell
oc set env deployment/frontend BACKEND_HOST=backend BACKEND_PORT=4000
```

Create the internal frontend Service:

```powershell
oc expose deployment/frontend --port=8080 --name=frontend
```

The frontend image is configured to communicate with the backend through the internal Service hostname `backend`.

## 7. Create the Public Route

Check the existing Routes:

```powershell
oc get routes
```

If the frontend Route does not exist, create it:

```powershell
oc expose service frontend
```

Retrieve the Route URL:

```powershell
oc get route frontend
```

Open the HTTPS URL displayed in the output to access the application.

The frontend is publicly accessible through the Route, while the backend and MySQL Services remain internal to the OpenShift project.

## 8. Verify the Deployment

Check Deployments:

```powershell
oc get deployments
```

Check Pods:

```powershell
oc get pods
```

Check Services:

```powershell
oc get services
```

Check persistent storage:

```powershell
oc get pvc
```

Check Routes:

```powershell
oc get routes
```

The expected resources are:

- `mysql`, `backend`, and `frontend` Deployments.
- Running Pods for all three components.
- `mysql`, `backend`, and `frontend` Services.
- A bound `mysql-pvc`.
- A public Route for the frontend.

## 9. Troubleshooting

### View application logs

MySQL:

```powershell
oc logs deployment/mysql
```

Backend:

```powershell
oc logs deployment/backend
```

Frontend:

```powershell
oc logs deployment/frontend
```

### Inspect a Pod

```powershell
oc describe pod <pod-name>
```
Replace `<pod-name>` with the actual Pod name from `oc get pods`.

