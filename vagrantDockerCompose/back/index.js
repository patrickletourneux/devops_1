import express from 'express'

const app = express()
const PORT = process.env.PORT || 3000

// Écrit une ligne par requête reçue (visible avec "kubectl logs" ou
// "docker compose logs"). Placé avant les routes, pour s'exécuter à chaque fois.
app.use((req, res, next) => {
  const agent = req.get('user-agent') || ''
  // Ignore les sondes de Kubernetes, qui rempliraient les logs
  if (!agent.startsWith('kube-probe')) {
    console.log(`${req.method} ${req.url}`)
  }
  next() // passe à la suite ; sans lui, la requête resterait bloquée
})

app.get('/', (req, res) => {
  // Le numéro de version permet de voir quelle image répond (vagrantK3s, étape 7)
  res.send('hello i am backend 1.1')
})

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`)
})
