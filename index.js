const express = require('express')
const QRCode = require('qrcode')
const { default: makeWASocket, useMultiFileAuthState, delay, DisconnectReason } = require('@whiskeysockets/baileys')
const pino = require('pino')
const fs = require('fs')
const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())
app.use(express.static(__dirname))

let sockGlobal = null
let qr = null

app.get('/', (req,res) => res.sendFile(__dirname + '/index.html'))

// ========== QR ROUTE ==========
app.get('/qr', async (req, res) => {
    try {
        if(sockGlobal) return res.json({qr: qr}) // already running

        if(!fs.existsSync('./temp')) fs.mkdirSync('./temp')
        const { state, saveCreds } = await useMultiFileAuthState('./temp')

        sockGlobal = makeWASocket({
            logger: pino({level:'silent'}),
            auth: state,
            browser:['Chrome (Linux)','Chrome','20.0.04'],
            printQRInTerminal: false
        })

        sockGlobal.ev.on('creds.update', saveCreds)
        
        sockGlobal.ev.on('connection.update', async (u) => {
            const { connection, qr: qrCode, lastDisconnect } = u
            if(qrCode) {
                qr = await QRCode.toDataURL(qrCode)
            }
            if(connection === 'open') { 
                qr = null 
                console.log('✅ LOGGED IN VIA QR')
            }
            if(connection === 'close') {
                qr = null
                const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut
                if(shouldReconnect) {
                    sockGlobal = null
                    setTimeout(() => app.get('/qr'), 3000)
                }
            }
        })
        setTimeout(() => res.json({ qr: qr }), 2000)
    } catch(e) { res.json({error: e.message}) }
})

// ========== PAIR ROUTE ==========
app.post('/pair', async (req, res) => {
    try {
        let number = req.body.number
        if(!number) return res.json({error: 'Number danna'})
        if(!number.startsWith('+')) number = '+' + number

        if(sockGlobal) await sockGlobal.end() // purana eka close

        if(!fs.existsSync('./temp')) fs.mkdirSync('./temp')
        const { state, saveCreds } = await useMultiFileAuthState('./temp')

        sockGlobal = makeWASocket({
            logger: pino({level:'silent'}),
            auth: state,
            browser:['Chrome (Linux)','Chrome','20.0.04']
        })
        sockGlobal.ev.on('creds.update', saveCreds)

        sockGlobal.ev.on('connection.update', (u) => {
            if(u.connection === 'open') {
                console.log('✅ LOGGED IN VIA PAIR')
            }
        })

        if(!state.creds.registered) {
            await delay(2000)
            let code = await sockGlobal.requestPairingCode(number)
            code = code?.match(/.{1,4}/g)?.join('-')
            res.json({ code })
        } else { 
            res.json({error: 'Already connected'}) 
        }
    } catch(e) { 
        console.log(e)
        res.json({error: 'Error. Number check karanna +94xxx'}) 
    }
})

app.listen(PORT, () => console.log(`Server running ${PORT}`))
