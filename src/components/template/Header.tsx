import classNames from '@/utils/classNames'
import { HEADER_HEIGHT } from '@/constants/theme.constant'
import { useSessionUser } from '@/store/authStore'
import type { ReactNode } from 'react'
import type { CommonProps } from '@/@types/common'

interface HeaderProps extends CommonProps {
    headerStart?: ReactNode
    headerEnd?: ReactNode
    headerMiddle?: ReactNode
    container?: boolean
    wrapperClass?: string
}

const Header = (props: HeaderProps) => {
    const {
        headerStart,
        headerEnd,
        headerMiddle,
        className,
        container,
        wrapperClass,
    } = props
    const authority = useSessionUser((state) => state.user.authority)
    const isPartnershipUser =
        authority?.[0] === 'partnership' || authority?.[0] === 'partner'

    return (
        <header className={classNames('header', className)}>
            <div
                className={classNames(
                    'header-wrapper',
                    container && 'container mx-auto',
                    wrapperClass,
                )}
                style={{ height: HEADER_HEIGHT }}
            >
                <div className="header-action header-action-start min-w-0">
                    <div className="flex shrink-0 items-center">{headerStart}</div>
                    <span className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100 sm:text-base">
                        {isPartnershipUser ? 'Partnership Panel' : 'Administrator Panel'}
                    </span>
                </div>
                {headerMiddle && (
                    <div className="header-action header-action-middle">
                        {headerMiddle}
                    </div>
                )}
                <div className="header-action header-action-end shrink-0">
                    {headerEnd}
                </div>
            </div>
        </header>
    )
}

export default Header
