import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Loader2, LockKeyhole, Server } from 'lucide-react'
import { useAuthStore } from '../auth/authStore'
import { useLanguage } from '../i18n'
import { DEFAULT_BASE_URL } from '../api/config'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'

export function OnboardingPage() {
  const { t } = useTranslation()
  const { language, setLanguage } = useLanguage()
  const {
    baseUrl: storedBaseUrl,
    apiKey: storedApiKey,
    status,
    error,
    save,
  } = useAuthStore()
  const [baseUrl, setBaseUrl] = useState(storedBaseUrl || DEFAULT_BASE_URL)
  const [apiKey, setApiKey] = useState(storedApiKey)
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!apiKey.trim()) return
    setSubmitting(true)
    try {
      await save(baseUrl, apiKey)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="pt-safe mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-10">
      <div className="flex justify-end gap-1 pt-2">
        {(['en', 'es'] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => void setLanguage(option)}
            className={
              language === option
                ? 'rounded-full bg-foreground px-2.5 py-1 text-[10px] font-semibold uppercase text-background'
                : 'rounded-full border border-border px-2.5 py-1 text-[10px] font-semibold uppercase text-muted-foreground'
            }
          >
            {option === 'en' ? 'EN' : 'ES'}
          </button>
        ))}
      </div>
      <div className="flex flex-1 flex-col justify-center">
        <div className="mb-8">
          <img
            src="/icons/icon.svg"
            alt=""
            className="mb-5 h-16 w-16 rounded-[18px] shadow-sm"
          />
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {t('onboarding.eyebrow')}
          </p>
          <h1 className="font-display mt-2 text-[3.2rem] leading-[0.9] tracking-tight">
            {t('onboarding.titleLine1')}
            <br />
            {t('onboarding.titleLine2')}
          </h1>
          <p className="mt-4 max-w-[34ch] text-sm leading-relaxed text-muted-foreground">
            {t('onboarding.description')}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="baseUrl" className="flex items-center gap-2">
              <Server className="h-3.5 w-3.5" />
              {t('onboarding.server')}
            </Label>
            <Input
              id="baseUrl"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder={DEFAULT_BASE_URL}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="apiKey" className="flex items-center gap-2">
              <LockKeyhole className="h-3.5 w-3.5" />
              {t('onboarding.apiKey')}
            </Label>
            <Input
              id="apiKey"
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder={t('onboarding.apiKeyPlaceholder')}
            />
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={submitting}>
            {submitting || status === 'checking' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            {t('onboarding.connect')}
          </Button>
        </form>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-muted-foreground">
          {t('onboarding.footer')}
        </p>
      </div>
    </main>
  )
}
