/** Projeto Supabase do Renan (o mesmo do Ping-Pong 3D). A chave "publishable" e publica por natureza: nunca ponha aqui a service_role. */
export const SUPABASE = { url: 'https://bfppwtuizofdxctueuvh.supabase.co', key: 'sb_publishable_fyOy6-gvUhvS4jlVpV2cDw_TYXSK1q_' };
/** Pacotes por segundo. O plano gratis aceita 100 mensagens/s somando envio e recebimento de todos. */
export const RATE = { world: 7, up: 6 };
/** Muda quando os pacotes mudam: versoes diferentes do jogo nao se misturam. */
export const PROTO = 3;
export const MAX_PLAYERS = 4;
