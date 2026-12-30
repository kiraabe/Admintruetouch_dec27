import axios from 'axios'
import Cookies from 'js-cookie'

const INACTIVITY_LIMIT = 30 * 60 * 1000
const WARNING_TIME = 2 * 60 * 1000
const REFRESH_AFTER = 5 * 60 * 1000
const CHECK_EVERY = 1000
const LAST_ACTIVITY_KEY = 'lastActivity'
const ACTIVITY_EVENTS = [
    'mousedown',
    'mousemove',
    'keydown',
    'wheel',
    'scroll',
    'touchstart',
]

interface SessionCallbacks {
    onWarning?: (secondsLeft: number) => void
    onActive?: () => void
}

interface TokenInfo {
    issuedAt: number
    expiresAt: number
}

let callbacks: SessionCallbacks = {}
let checkInterval: ReturnType<typeof setInterval> | null = null
let refreshPromise: Promise<boolean> | null = null
let lastRefreshAttempt = 0

const getToken = () =>
    localStorage.getItem('token') || Cookies.get('token') || ''

const readToken = (token: string): TokenInfo | null => {
    try {
        const payload = token.split('.')[1]
        if (!payload) return null
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
        const claims = JSON.parse(
            atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')),
        )
        const issuedAt = typeof claims.iat === 'number' ? claims.iat * 1000 : 0
        const expiresAt =
            typeof claims.exp === 'number' ? claims.exp * 1000 : Infinity
        return { issuedAt, expiresAt }
    } catch {
        return null
    }
}

const getLastActivity = (issuedAt: number) =>
    Math.max(Number(localStorage.getItem(LAST_ACTIVITY_KEY)) || 0, issuedAt)

const saveActivity = () =>
    localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()))

const check = (): number | null => {
    const token = getToken()
    const info = token ? readToken(token) : null
    const now = Date.now()
    const timeLeft = info
        ? getLastActivity(info.issuedAt) + INACTIVITY_LIMIT - now
        : 0

    if (!info || info.expiresAt <= now || timeLeft <= 0) {
        SessionService.expireSession()
        return null
    }

    if (timeLeft <= WARNING_TIME) {
        callbacks.onWarning?.(Math.ceil(timeLeft / 1000))
    } else {
        callbacks.onActive?.()
    }
    return timeLeft
}

const handleActivity = () => {
    const timeLeft = check()
    if (timeLeft === null || timeLeft <= WARNING_TIME) return

    saveActivity()

    const now = Date.now()
    const info = readToken(getToken())
    if (
        info &&
        now - info.issuedAt > REFRESH_AFTER &&
        now - lastRefreshAttempt > 60000
    ) {
        SessionService.extendSession()
    }
}

const getRefreshUrl = () => {
    const baseURL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(
        /\/+$/,
        '',
    )
    const apiBaseURL = baseURL.endsWith('/api') ? baseURL : `${baseURL}/api`
    return `${apiBaseURL}/auth/refresh`
}

export const SessionService = {
    start: (newCallbacks: SessionCallbacks) => {
        SessionService.stop()
        callbacks = newCallbacks
        if (check() === null) return

        checkInterval = setInterval(check, CHECK_EVERY)
        ACTIVITY_EVENTS.forEach((event) =>
            document.addEventListener(event, handleActivity, true),
        )
    },

    stop: () => {
        if (checkInterval) clearInterval(checkInterval)
        checkInterval = null
        ACTIVITY_EVENTS.forEach((event) =>
            document.removeEventListener(event, handleActivity, true),
        )
    },

    extendSession: (): Promise<boolean> => {
        if (refreshPromise) return refreshPromise

        const token = getToken()
        if (!token) {
            SessionService.expireSession()
            return Promise.resolve(false)
        }

        lastRefreshAttempt = Date.now()
        refreshPromise = (async () => {
            try {
                const response = await axios.post(
                    getRefreshUrl(),
                    {},
                    { headers: { Authorization: `Bearer ${token}` } },
                )

                if (!response.data?.token || getToken() !== token) return false

                localStorage.setItem('token', response.data.token)
                Cookies.set('token', response.data.token, { expires: 7 })
                return true
            } catch (error) {
                if (
                    axios.isAxiosError(error) &&
                    error.response?.status === 401
                ) {
                    SessionService.expireSession()
                }
                console.error('Failed to extend session:', error)
                return false
            } finally {
                refreshPromise = null
            }
        })()

        return refreshPromise
    },

    continueSession: async () => {
        const extended = await SessionService.extendSession()
        if (extended) {
            saveActivity()
            check()
        }
        return extended
    },

    expireSession: () => {
        SessionService.stop()
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        localStorage.removeItem('sessionUser')
        localStorage.removeItem(LAST_ACTIVITY_KEY)
        sessionStorage.clear()
        Cookies.remove('token')
        window.location.href = '/sign-in'
    },
}

export default SessionService
