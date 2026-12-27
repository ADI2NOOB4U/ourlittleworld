# Docker Desktop Development Infrastructure

This Compose project provides MySQL 8.4 and Redis 7 for local backend development.

- MySQL: `127.0.0.1:3306`
- Redis: `127.0.0.1:6379`
- MySQL data: Docker volume `olw_backend_mysql_data`
- Redis data: Docker volume `olw_backend_redis_data`
- Private network: `olw-backend-private`

## First-time setup

Open PowerShell in the repository root:

```powershell
cd C:\Users\maste\Desktop\code
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` and set unique local values for:

- `MYSQL_PASSWORD`
- `MYSQL_ROOT_PASSWORD`
- `REDIS_PASSWORD`

Never commit `backend\.env`.

## Start services

```powershell
cd C:\Users\maste\Desktop\code\backend
docker compose up -d
docker compose ps
```

Expected service status:

```text
mysql    Up ... (healthy)    127.0.0.1:3306->3306/tcp
redis    Up ... (healthy)    127.0.0.1:6379->6379/tcp
```

## View logs

```powershell
cd C:\Users\maste\Desktop\code\backend
docker compose logs -f
```

Stop following logs with `Ctrl+C`.

To view one service only:

```powershell
docker compose logs -f mysql
docker compose logs -f redis
```

## Check health

```powershell
cd C:\Users\maste\Desktop\code\backend
docker compose ps
docker inspect --format '{{.State.Health.Status}}' olw-backend-mysql-1
docker inspect --format '{{.State.Health.Status}}' olw-backend-redis-1
```

Each container should report `healthy`.

## Restart services

Restart both services:

```powershell
docker compose restart
```

Restart one service:

```powershell
docker compose restart mysql
docker compose restart redis
```

## Stop services safely

```powershell
cd C:\Users\maste\Desktop\code\backend
docker compose down
```

`docker compose down` stops and removes the containers and network but preserves both named volumes and their data.

## Preserve database data

Before major changes, back up MySQL:

```powershell
docker compose exec -T mysql sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" our_little_world' > our_little_world.sql
```

Redis persistence is stored in `olw_backend_redis_data` while `appendonly yes` is enabled.

List volumes:

```powershell
docker volume ls --filter name=olw_backend_
```

## Reset development data

WARNING: The following commands permanently delete MySQL and Redis development data. Back up anything important first.

```powershell
cd C:\Users\maste\Desktop\code\backend
docker compose down
docker volume rm olw_backend_mysql_data olw_backend_redis_data
docker compose up -d
```

Do not use `docker compose down -v` during normal shutdown. It deletes volumes and development data.

## Direct health commands

MySQL:

```powershell
docker compose exec mysql sh -c 'mysqladmin ping -h 127.0.0.1 -uroot -p"$MYSQL_ROOT_PASSWORD" --silent'
```

Redis:

```powershell
docker compose exec redis sh -c 'redis-cli -a "$REDIS_PASSWORD" --no-auth-warning ping'
```

The Redis response should be `PONG`.
