# steps for manual run
## create 3 secrets for sensitive data:
DB password
DB root password
JWT
(you can create .txt files and copy them into the secret)

## create 1 volume:
delivery-volume

## create 1 network:
delivery-network

## run the mysql image:
### (dont forget to swap in with your secret, dockerhub username and volume names):
podman run -d --name mysql --network delivery-net -v delivery-volume:/var/lib/mysql   --secret mysql_password --secret mysql_root_password -e MYSQL_DATABASE=delivery   
-e MYSQL_USER=appuser -e MYSQL_PASSWORD_FILE=/run/secrets/mysql_password   
-e MYSQL_ROOT_PASSWORD_FILE=/run/secrets/mysql_root_password docker.io/seifeldinmahmoud/delivery-mysql:1.0

## run the backend image:
### (dont forget to swap in with your secret, dockerhub username and volume names):
podman run -d --name backend --network delivery-net -p 4000:4000 
--secret mysql_password --secret jws   -e PORT=4000   -e DB_HOST=mysql
-e DB_PORT=3306 -e DB_NAME=delivery   -e DB_USERNAME=appuser -e DB_DIALECT=mysql 
-e DB_PASSWORD_FILE=/run/secrets/mysql_password   -e JWT_SECRET_FILE=/run/secrets/jws
-e JWT_EXPIRATION=1d   docker.io/seifeldinmahmoud/delivery-backend:1.0

## run the frontend image:
### (dont forget to swap in with your secret, dockerhub username and volume names):

