# syntax=docker/dockerfile:1

# ---------- build ----------
FROM maven:3.10.2-eclipse-temurin-27@sha256:f290c21ed5f807f94c4d9cb4bfd7d73fa2be3b3905ee508130352935eea0e23f AS build
WORKDIR /build

# Dependencies (changes if pom.xml changes)
COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn -B -q dependency:go-offline

# Source code
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -DskipTests package \
    && cp target/*.jar /build/app.jar

# ---------- runtime ----------
FROM eclipse-temurin:25-jre@sha256:daac5882d913911e9e6a8636545b89fa774963a97a2f18f57825d288246ff15a AS runtime
WORKDIR /app

# User without privilegies
RUN useradd --system --uid 1001 --create-home spring

COPY --from=build /build/app.jar /app/app.jar

# keys/ receives JWT keys
RUN mkdir -p /app/keys && chown -R spring:spring /app

USER spring
EXPOSE 8080

ENV JAVA_OPTS="-XX:MaxRAMPercentage=75.0"

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
