FROM python:3.11-slim

WORKDIR /usr/app
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY install_node_graft.sh /usr/app/install_node_graft.sh
RUN chmod +x /usr/app/install_node_graft.sh && /usr/app/install_node_graft.sh

COPY . /usr/app/

RUN curl -fsSL grft.dev/get/gg | sh && dpkg -i gg.deb && rm gg.deb

EXPOSE 80 81

CMD ["sh", "-c", "exec gg --runtime python --modules ./adjudicator_service/ --corsConfig /usr/app/cors.config --port \"${PORT:-80}\""]
