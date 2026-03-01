# ---- Build Stage ----
FROM eclipse-temurin:${{ values.javaVersion }}-jdk AS builder
WORKDIR /app
COPY . .
RUN chmod +x ./gradlew 2>/dev/null || true
RUN ./gradlew bootJar --no-daemon -x test || \
    (chmod +x ./mvnw 2>/dev/null && ./mvnw package -DskipTests)

# ---- Runtime Stage ----
FROM eclipse-temurin:${{ values.javaVersion }}-jre
WORKDIR /app

RUN groupadd -r appuser && useradd -r -g appuser -d /app appuser
COPY --from=builder /app/build/libs/*.jar app.jar

RUN chown -R appuser:appuser /app
USER appuser

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD curl -f http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "app.jar"]
