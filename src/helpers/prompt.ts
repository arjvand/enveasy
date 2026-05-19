import { createInterface } from 'readline'

export async function confirm(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve, reject) => {
    rl.on('error', (err) => { rl.close(); reject(err) })
    rl.question(question, (answer) => {
      rl.close()
      resolve(answer === '' || answer.toLowerCase() === 'y')
    })
  })
}

export async function promptValue(key: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve, reject) => {
    rl.on('error', (err) => { rl.close(); reject(err) })
    rl.question(`  Enter value for ${key}: `, (value) => {
      rl.close()
      resolve(value)
    })
  })
}
