const express = require('express')
const { default: makeWASocket, useMultiFileAuthState, delay } = require('@whiskeysockets/baileys')
const pino = require('pino')
const fs = require('fs')
const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())
app.use(express.static(__dirname))

// ========== PAIR API ==========
app.post('/pair', async (req, res) => {
    let number = req.body.number
    if(!number) return res.json({error: 'Number required'})

    // + thiyenam thiyenna. nathnam add karanna
    if(!number.startsWith('+')) number = '+' + number

    if(!fs.existsSync('./temp')) fs.mkdirSync('./temp')
    const { state, saveCreds } = await useMultiFileAuthState('./temp')

    const sock = makeWASocket({ 
    logger: pino({level:'silent'}), 
    auth: state, 
    browser:['Chrome (Linux)','Chrome','20.0.04'],  // <-- MEHEMA
    printQRInTerminal: false
    })

    sock.ev.on('creds.update', saveCreds)

    if(!state.creds.registered) {
        await delay(3000)
        try {
            let code = await sock.requestPairingCode(number)
            code = code?.match(/.{1,4}/g)?.join('-') || code
            res.json({ code })
        } catch(e) {
            console.log("Pair Error:", e)
            res.json({ error: 'Invalid number. Try again' })
        } finally {
            await sock.end()
            setTimeout(() => fs.rmSync('./temp', { recursive: true, force: true }), 2000)
        }
    }
})

// ========== BOT WITH PLUGINS ==========
async function startBot() {
    if(!fs.existsSync('./temp')) fs.mkdirSync('./temp')
    const { state, saveCreds } = await useMultiFileAuthState('./temp')
    const sock = makeWASocket({
    logger: pino({level:'silent'}),
    auth: state,
    browser:['Chrome (Linux)','Chrome','20.0.04']  // <-- MEHEMA
})

    sock.ev.on('creds.update', saveCreds)

    sock.ev.on('connection.update', (update) => {
        const { connection } = update
        if(connection === 'open') console.log('✅ Bot Connected')
        if(connection === 'close') {
            console.log('❌ Bot Disconnected. Cleaning session...')
            fs.rmSync('./temp', { recursive: true, force: true })
        }
    })

    sock.ev.on('messages.upsert', async ({messages}) => {
        const msg = messages[0]
        if(!msg.message || msg.key.fromMe) return
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text || ''
        if(!text.startsWith('.')) return
        const cmd = text.slice(1).split(' ')[0].toLowerCase()
        const from = msg.key.remoteJid

        // Load plugins
        if(!fs.existsSync('./plugins')) return
        const files = fs.readdirSync('./plugins')
        for(const file of files){
            const plugin = require(`./plugins/${file}`)
            if(plugin.command.includes(cmd)){
                plugin.execute(sock, msg)
            }
        }
    })
    console.log('Bot Starting...')
}

// Bot auto start after 5s
setTimeout(startBot, 5000)

// ========== SERVER ==========
app.listen(PORT, () => console.log(`Web: http://0.0.0.0:${PORT}`))
