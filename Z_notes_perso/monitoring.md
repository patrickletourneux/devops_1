# Prometheus, Alertmanager, and Grafana.

minikube kubectl -- apply -R -f monitoring/ # lance monitoring manifests

minikube -n monitoring service grafana-service  # lance grafana, donne url du dashboard
minikube -n monitoring service alertmanager-service # lance alertmanagr, donne url alertmanager
minikube -n monitoring service prometheus-service   # lance prometheus, donne url prometheus
minikube kubectl -- get cronjobs.batch -l app=bbs-warrior # see cron job

# pattern The Golden Signals are
latency, traffic, errors, and saturation.

* Latency is the time it takes for a service to process a request. 
* Traffic is how many requests an application is receiving.
* Errors refers to the number of errors an application is reporting (such as a web server reporting 500s). 
* Saturation is how full a service is. For a saturation signal, you could measure CPU usage to determine how much headroom is left on the system before the application or host becomes slow or unresponsive.

# pattern RED(rate, error,and duration)

# pattern USE (utilization, saturation, and errors)

# PromQL
PromQL is a query language built into the Prometheus application

`rate(telnet_server_connection_errors_total{job="kubernetes-pods"}[2m])`
