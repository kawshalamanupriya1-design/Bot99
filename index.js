const express = require('express')
const { default: makeWASocket, useMultiFileAuthState, delay } = require('@whiskeysockets/baileys')
const pino = require('pino')
const fs = require('fs')
const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())
app.use(express.static(__dirname))

// PAIR API
app.post('/pair', async (req, res) => {
    const number = req.body.number
    if(!number) return res.json({error: 'Number required'})

    if(!fs.existsSync('./temp')) fs.mkdirSync('./temp')
    const { state, saveCreds } = await useMultiFileAuthState('./temp')
    const sock = makeWASocket({ logger: pino({level:'silent'}), auth: state, browser:['KATANA','Chrome','1.0.0'] })

    if(!state.creds.registered) {
        await delay(3000)
        try {
            const code = await sock.requestPairingCode(number)
            res.json({ code: code.match(/.{1,4}/g).join('-') })
        } catch(e) { res.json({ error: 'Invalid number' }) }
    }
    await delay(15000) // 15s wait
    await sock.end()
    fs.rmSync('./temp', { recursive: true, force: true }) // NO SESSION SAVE
})

// BOT WITH PLUGINS
async function startBot() {
    if(!fs.existsSync('./temp')) fs.mkdirSync('./temp')
    const { state } = await useMultiFileAuthState('./temp')
    const sock = makeWASocket({ logger: pino({level:'silent'}), auth: state, browser:['KATANA-MD','Chrome','1.0.0'] })

    sock.ev.on('messages.upsert', async ({messages}) => {
        const msg = messages[0]
        if(!msg.message || msg.key.fromMe) return
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text || ''
        if(!text.startsWith('.')) return
        const cmd = text.slice(1).split(' ')[0].toLowerCase()
        const from = msg.key.remoteJid

        // Load plugins
        const files = fs.readdirSync('./plugins')
        for(const file of files){
            const plugin = require(`./plugins/${file}`)
            if(plugin.command.includes(cmd)){
                plugin.execute(sock, msg)
            }
        }
    })
    console.log('Bot Started')
}

// Bot auto start after 5s
setTimeout(startBot, 5000)

app.listen(PORT, () => console.log(`Web: http://0.0.0.0:${PORT}`))
