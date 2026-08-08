module.exports = {
    command: ['ping'],
    execute: async (sock, msg) => {
        const from = msg.key.remoteJid
        const start = Date.now()
        await sock.sendMessage(from, { text: `Pong! ${Date.now()-start}ms` })
    }
}
