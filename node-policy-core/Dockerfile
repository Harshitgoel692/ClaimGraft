FROM node:24

WORKDIR /usr/app
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY policy-service/package.json policy-service/package-lock.json /usr/app/policy-service/
RUN npm ci --omit=dev --no-audit --no-fund --prefix /usr/app/policy-service

COPY . /usr/app/
RUN curl -fsSL grft.dev/get/gg | sh && dpkg -i gg.deb && rm gg.deb

EXPOSE 80 81

CMD ["sh", "-c", "exec gg /usr/app/policy-service/package.json --runtime nodejs --mcpBaseClass PolicyRuleCore --corsConfig /usr/app/cors.config --useContext=1 --port \"${PORT:-80}\""]
