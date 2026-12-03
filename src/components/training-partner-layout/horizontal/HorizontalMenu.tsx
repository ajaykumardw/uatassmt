'use client'

import { useParams } from 'next/navigation'

import { useTheme } from '@mui/material/styles'

import type { getDictionary } from '@/utils/getDictionary'
import type { VerticalMenuContextProps } from '@menu/components/vertical-menu/Menu'

import HorizontalNav, { Menu, MenuItem, SubMenu } from '@menu/horizontal-menu'
import VerticalNavContent from './VerticalNavContent'

import useVerticalNav from '@menu/hooks/useVerticalNav'
import { useSettings } from '@core/hooks/useSettings'
import { usePermissions } from '@/hooks/usePermissions'

import StyledHorizontalNavExpandIcon from '@menu/styles/horizontal/StyledHorizontalNavExpandIcon'
import StyledVerticalNavExpandIcon from '@menu/styles/vertical/StyledVerticalNavExpandIcon'

import menuItemStyles from '@core/styles/horizontal/menuItemStyles'
import menuRootStyles from '@core/styles/horizontal/menuRootStyles'
import verticalNavigationCustomStyles from '@core/styles/vertical/navigationCustomStyles'
import verticalMenuItemStyles from '@core/styles/vertical/menuItemStyles'
import verticalMenuSectionStyles from '@core/styles/vertical/menuSectionStyles'

type RenderExpandIconProps = {
  level?: number
}

type RenderVerticalExpandIconProps = {
  open?: boolean
  transitionDuration?: VerticalMenuContextProps['transitionDuration']
}

const RenderExpandIcon = ({ level }: RenderExpandIconProps) => (
  <StyledHorizontalNavExpandIcon level={level}>
    <i className='tabler-chevron-right' />
  </StyledHorizontalNavExpandIcon>
)

const RenderVerticalExpandIcon = ({ open, transitionDuration }: RenderVerticalExpandIconProps) => (
  <StyledVerticalNavExpandIcon open={open} transitionDuration={transitionDuration}>
    <i className='tabler-chevron-right' />
  </StyledVerticalNavExpandIcon>
)

const HorizontalMenu = ({ dictionary }: { dictionary: Awaited<ReturnType<typeof getDictionary>> }) => {
  const verticalNavOptions = useVerticalNav()
  const theme = useTheme()
  const { settings } = useSettings()
  const params = useParams()
  const { hasPermission } = usePermissions()

  const { skin } = settings
  const { transitionDuration } = verticalNavOptions
  const { lang: locale } = params

  return (
    <HorizontalNav
      switchToVertical
      verticalNavContent={VerticalNavContent}
      verticalNavProps={{
        customStyles: verticalNavigationCustomStyles(verticalNavOptions, theme),
        backgroundColor: skin === 'bordered' ? 'var(--mui-palette-background-paper)' : 'var(--mui-palette-background-default)'
      }}
    >
      <Menu
        rootStyles={menuRootStyles(theme)}
        renderExpandIcon={({ level }) => <RenderExpandIcon level={level} />}
        menuItemStyles={menuItemStyles(settings, theme)}
        renderExpandedMenuItemIcon={{ icon: <i className='tabler-circle text-xs' /> }}
        popoutMenuOffset={{
          mainAxis: ({ level }) => (level && level > 0 ? 14 : 12),
          alignmentAxis: 0
        }}
        verticalMenuProps={{
          menuItemStyles: verticalMenuItemStyles(verticalNavOptions, theme, settings),
          renderExpandIcon: ({ open }) => (
            <RenderVerticalExpandIcon open={open} transitionDuration={transitionDuration} />
          ),
          renderExpandedMenuItemIcon: { icon: <i className='tabler-circle text-xs' /> },
          menuSectionStyles: verticalMenuSectionStyles(verticalNavOptions, theme)
        }}
      >
        <MenuItem href={`/${locale}/training-partner`} icon={<i className='tabler-smart-home' />}>
          {dictionary['navigation'].dashboard}
        </MenuItem>
        <MenuItem href={`/${locale}/tc`} icon={<i className='tabler-building-bank' />}>
          {dictionary['navigation'].tc}
        </MenuItem>
        {hasPermission('batch') && (
          <SubMenu label={dictionary['navigation'].batches} icon={<i className='tabler-stack-2' />}>
            <MenuItem href={`/${locale}/training-partner/batches`}>{dictionary['navigation'].list}</MenuItem>
            <MenuItem href={`/${locale}/training-partner/batches/pending`}>Pending</MenuItem>
            <MenuItem href={`/${locale}/training-partner/batches/today`}>Today</MenuItem>
            <MenuItem href={`/${locale}/training-partner/batches/completed`}>Completed</MenuItem>
          </SubMenu>
        )}
        {hasPermission('report') && (
          <SubMenu label='Reports' icon={<i className='tabler-chart-bar' />}>
            <MenuItem href={`/${locale}/training-partner/reports/pc-wise`}>PC Wise</MenuItem>
            <MenuItem href={`/${locale}/training-partner/reports/nos`}>NOS</MenuItem>
            <MenuItem href={`/${locale}/training-partner/reports/candidate-result`}>Candidate Result</MenuItem>
          </SubMenu>
        )}
        <MenuItem href={`/${locale}/training-partner/training-resource`} icon={<i className='tabler-git-merge' />}>
          Training Resources
        </MenuItem>
        <MenuItem href={`/${locale}/training-partner/invoices`} icon={<i className='tabler-file-description' />}>
          Invoices
        </MenuItem>
      </Menu>
    </HorizontalNav>
  )
}

export default HorizontalMenu
