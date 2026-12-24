import { FC, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { applyThemeMode } from '~app/utils/color-scheme'
import { ThemeMode, getUserThemeMode, setUserThemeMode } from '~services/theme'
import Select from '../Select'

const ThemeSettingModal: FC = () => {
  const { t } = useTranslation()
  const [themeMode, setThemeMode] = useState(getUserThemeMode())

  const onThemeModeChange = useCallback((mode: ThemeMode) => {
    setUserThemeMode(mode)
    setThemeMode(mode)
    applyThemeMode(mode)
  }, [])

  return (
    <div className="pb-10 flex flex-col gap-5">
      <div className="w-[300px]">
        <p className="font-bold text-lg mb-3">{t('Theme Mode')}</p>
        <Select
          options={[
            { name: t('Auto'), value: ThemeMode.Auto },
            { name: t('Light'), value: ThemeMode.Light },
            { name: t('Dark'), value: ThemeMode.Dark },
          ]}
          value={themeMode}
          onChange={onThemeModeChange}
        />
      </div>
    </div>
  )
}

export default ThemeSettingModal
