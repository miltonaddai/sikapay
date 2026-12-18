import { app } from "./app.js"

const PORT = Number(process.env.PORT) || 4004

app.listen(PORT, () => {
  console.log(`SikaPay sandbox API listening on http://localhost:${PORT}`)
})
