module.exports = {
    command: ['menu','help'],
    execute: async (sock, msg) => {
        const from = msg.key.remoteJid
        let txt = `*KATANA MINI BOT*\n\n`
        txt += `.menu - Show this\n`
        txt += `.ping - Check speed\n`
        txt += `.owner - Owner contact\n`
        await sock.sendMessage(from, { text: txt })
    }
}
