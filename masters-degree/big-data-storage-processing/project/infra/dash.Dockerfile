FROM python:3.12-slim
COPY wheels-dash /w
RUN pip install --no-index --find-links /w streamlit plotly trino cassandra-driver pandas && rm -rf /w
