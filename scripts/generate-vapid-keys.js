import webpush from "web-push"

const vapidKeys = webpush.generateVAPIDKeys()

console.log("=== VAPID Keys Geradas ===")
console.log("")
console.log("NEXT_PUBLIC_VAPID_PUBLIC_KEY=" + vapidKeys.publicKey)
console.log("")
console.log("VAPID_PRIVATE_KEY=" + vapidKeys.privateKey)
console.log("")
console.log("Adicione essas variaveis de ambiente no seu projeto Vercel.")
