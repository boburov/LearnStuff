import express from 'express'
import { lahza } from './lahza/api.js'

const app = express()
const port = Number(process.env.PORT || 3001)

app.disable('x-powered-by')
app.set('trust proxy', 'loopback, uniquelocal') // nginx ortidagi haqiqiy IP va https
app.use('/api/lahza', lahza) // o'zi o'qiydi: loyiha va media express.json chegarasidan katta
app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'learnstuff-server' })
})

app.listen(port, () => {
  console.log(`LearnStuff API listening on http://localhost:${port}`)
})
