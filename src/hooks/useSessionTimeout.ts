import { useEffect, useState } from 'react'
import SessionService from '@/services/SessionService'

export const useSessionTimeout = () => {
    const [showWarning, setShowWarning] = useState(false)
    const [timeLeft, setTimeLeft] = useState(0)

    useEffect(() => {
        SessionService.start({
            onWarning: (secondsLeft) => {
                setTimeLeft(secondsLeft)
                setShowWarning(true)
            },
            onActive: () => setShowWarning(false),
        })

        return () => SessionService.stop()
    }, [])

    return {
        showWarning,
        timeLeft,
        handleExtendSession: SessionService.continueSession,
    }
}
