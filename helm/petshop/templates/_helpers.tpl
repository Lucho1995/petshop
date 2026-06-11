{{- define "petshop.fullname" -}}
{{- .Release.Name -}}
{{- end -}}

{{- define "petshop.labels" -}}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end -}}

{{- define "petshop.image" -}}
{{- if .root.Values.image.registry -}}
{{ .root.Values.image.registry }}/{{ .repository }}:{{ .root.Values.image.tag }}
{{- else -}}
{{ .repository }}:{{ .root.Values.image.tag }}
{{- end -}}
{{- end -}}

{{- define "petshop.backendEnv" -}}
envFrom:
  - configMapRef:
      name: {{ include "petshop.fullname" . }}-config
  - secretRef:
      name: {{ include "petshop.fullname" . }}-secrets
{{- end -}}
