FROM python:3.12-slim
WORKDIR /app
COPY server/reit_api/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY scripts/reit_analysis.py /app/scripts/reit_analysis.py
COPY server/reit_api /app/server/reit_api
RUN useradd --create-home analyst && mkdir /data && chown analyst /data
USER analyst
ENV REIT_DB_PATH=/data/reit-api.sqlite3
EXPOSE 8000
CMD ["sh", "-c", "uvicorn server.reit_api.app:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1 --no-proxy-headers"]
