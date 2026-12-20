import express from 'express'

const app = express()
const PORT = process.env.PORT || 3000

app.get('/', (req, res) => {
  res.send('hello i am backend')
})

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`)
})
