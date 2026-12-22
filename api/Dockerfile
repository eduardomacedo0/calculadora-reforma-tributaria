# API oficial da calculadora da Receita Federal, sem nenhuma alteração.
# O código vem do repositório público, travado na versão testada com esta interface.
# Para atualizar: troque o commit, gere de novo web/dados/indice.json e teste.
FROM eclipse-temurin:25-jdk AS build
ARG REPO=https://github.com/ReceitaFederal/calculadora-rtc-regime-regular.git
ARG COMMIT=0d4b073da96db8d015e50736d1552bbc7623224e
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git && rm -rf /var/lib/apt/lists/*
WORKDIR /src
RUN git init -q . && git fetch -q --depth 1 "$REPO" "$COMMIT" && git checkout -q FETCH_HEAD
RUN mkdir -p calculadora/db \
 && sh ./mvnw -q flyway:migrate -Dflyway.configFiles=./flyway/flyway-pro.conf --batch-mode --errors \
 && sh ./mvnw -q package -DskipTests --batch-mode \
 && java -Djarmode=tools -jar target/api-regime-geral.jar extract --destination /app \
 && mkdir -p /app/calculadora && cp -r calculadora/db /app/calculadora/db

FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=build /app ./
ENV OPCOES="-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Dspring.profiles.active=offline -Dmanagement.server.port=-1"
# Grava um cache de inicialização para a API acordar mais rápido
RUN java $OPCOES -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh -jar api-regime-geral.jar > /dev/null
CMD ["sh", "-c", "exec java $OPCOES -XX:AOTCache=app.aot -Dserver.port=${PORT:-80} -jar api-regime-geral.jar"]
