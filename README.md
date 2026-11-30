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

