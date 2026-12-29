import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react'
import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { useStore } from '../lib/store'

export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes))

/* ------------------------------------------------------------------ */
/* Botões                                                              */
/* ------------------------------------------------------------------ */

type Variante = 'primario' | 'secundario' | 'ghost' | 'perigo' | 'sucesso' | 'aviso'
type Tamanho = 'sm' | 'md' | 'lg' | 'icone'

const variantes: Record<Variante, string> = {
  primario:
    'text-white bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 hover:brightness-110 shadow-soft hover:shadow-hover dark:shadow-dark-soft',
  secundario:
    'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-sm dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700',
  ghost: 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
  perigo:
    'text-white bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-110 shadow-soft dark:shadow-dark-soft',
  sucesso:
    'text-white bg-gradient-to-r from-emerald-500 to-green-600 hover:brightness-110 shadow-soft dark:shadow-dark-soft',
  aviso: 'text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 shadow-soft dark:shadow-dark-soft',
}

/* As alturas ficam generosas no celular para facilitar leitura e toque
   (especialmente para o proprietário no mobile). */
const tamanhos: Record<Tamanho, string> = {
  sm: 'min-h-[42px] px-3.5 py-2 text-sm gap-1.5 sm:min-h-0 sm:h-9 sm:px-3 sm:py-1.5 sm:text-xs',
  md: 'min-h-[48px] px-4 py-2.5 text-base gap-2 sm:min-h-0 sm:h-10 sm:px-3.5 sm:py-2 sm:text-sm sm:gap-1.5',
  lg: 'min-h-[54px] px-5 py-3 text-base gap-2 sm:h-12',
  icone: 'h-11 w-11 text-base sm:h-9 sm:w-9 sm:text-sm',
}

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante
  tamanho?: Tamanho
  icone?: LucideIcon
  carregando?: boolean
}

export function Botao({
  variante = 'primario',
  tamanho = 'md',
  icone: Icone,
  carregando,
  className,
  children,
  disabled,
  ...props
}: BotaoProps) {
  return (
    <button
      {...props}
      disabled={disabled || carregando}
      className={cn(
        'inline-flex items-center justify-center rounded-xl font-bold transition-all duration-200 active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-50',
        variantes[variante],
        tamanhos[tamanho],
        className,
      )}
    >
      {carregando ? <Loader2 className="h-5 w-5 animate-spin sm:h-4 sm:w-4" /> : Icone ? <Icone className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" /> : null}
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Cartões                                                             */
/* ------------------------------------------------------------------ */

export function Cartao({
  className,
  children,
  hover = true,
}: {
  className?: string
  children: ReactNode
  hover?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-100 bg-white p-4 shadow-soft transition-all duration-200 dark:border-slate-800 dark:bg-slate-900 dark:shadow-dark-soft',
        hover && 'hover:-translate-y-0.5 hover:shadow-hover dark:hover:shadow-dark-hover',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function CartaoResumo({
  titulo,
  valor,
  icone: Icone,
  gradiente,
  sub,
  quebrarSub = false,
}: {
  titulo: string
  valor: ReactNode
  icone: LucideIcon
  gradiente: string
  sub?: string
  /** quando o texto de apoio traz um valor em R$, deixa quebrar linha em vez de cortar os dígitos */
  quebrarSub?: boolean
}) {
  return (
    <Cartao className="flex items-center gap-3 p-3.5 sm:p-4">
      <div
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-soft dark:shadow-dark-soft',
          gradiente,
        )}
      >
        <Icone className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{titulo}</p>
        <p className="break-words text-xl font-black leading-tight text-slate-800 sm:text-2xl dark:text-slate-100">{valor}</p>
        {sub ? (
          <p
            className={cn(
              'text-xs font-medium text-slate-500 dark:text-slate-400',
              quebrarSub ? 'break-words' : 'truncate',
            )}
          >
            {sub}
          </p>
        ) : null}
      </div>
    </Cartao>
  )
}

/* ------------------------------------------------------------------ */
/* Etiquetas                                                           */
/* ------------------------------------------------------------------ */

export function Etiqueta({
  children,
  className,
  icone: Icone,
}: {
  children: ReactNode
  className?: string
  icone?: LucideIcon
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide',
        className,
      )}
    >
      {Icone ? <Icone className="h-3 w-3" /> : null}
      {children}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Campos de formulário                                                */
/* ------------------------------------------------------------------ */

export function Campo({
  label,
  obrigatorio,
  children,
  dica,
  erro,
  className,
}: {
  label?: string
  obrigatorio?: boolean
  children: ReactNode
  dica?: string
  erro?: string
  className?: string
}) {
  return (
    <label className={cn('block', className)}>
      {label ? (
        <span className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">
          {label} {obrigatorio ? <span className="text-rose-500">*</span> : null}
        </span>
      ) : null}
      {children}
      {erro ? <span className="mt-1 block text-xs font-medium text-rose-600 dark:text-rose-400">{erro}</span> : null}
      {dica && !erro ? <span className="mt-1 block text-xs text-slate-400 dark:text-slate-500">{dica}</span> : null}
    </label>
  )
}

const baseCampo =
  'w-full min-h-[46px] rounded-xl border border-slate-200 bg-white py-2.5 text-base font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-100 disabled:bg-slate-50 sm:min-h-0 sm:py-2 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-purple-500 dark:focus:ring-purple-500/20 dark:disabled:bg-slate-900'

export const Entrada = ({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) => {
  const temPaddingEsquerdo = Boolean(className && /\bpl-/.test(className))
  return (
    <input
      {...props}
      className={cn(baseCampo, temPaddingEsquerdo ? 'pr-3.5 sm:pr-3' : 'px-3.5 sm:px-3', className)}
    />
  )
}

export const AreaTexto = ({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea {...props} className={cn(baseCampo, 'min-h-[76px] resize-y px-3.5 sm:px-3', className)} />
)

export const Selecao = ({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...props} className={cn(baseCampo, 'cursor-pointer pl-3.5 pr-8 sm:pl-3', className)}>
    {children}
  </select>
)

export function Interruptor({
  ativo,
  onChange,
  label,
  descricao,
}: {
  ativo: boolean
  onChange: (v: boolean) => void
  label: string
  descricao?: string
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!ativo)}
      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 text-left transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
    >
      <span
        className={cn(
          'relative h-[26px] w-[46px] shrink-0 rounded-full transition',
          ativo ? 'bg-gradient-to-r from-pink-500 to-purple-600' : 'bg-slate-300 dark:bg-slate-600',
        )}
      >
        <span
          className={cn(
            'absolute top-[3px] h-5 w-5 rounded-full bg-white shadow transition-all',
            ativo ? 'left-[23px]' : 'left-[3px]',
          )}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</span>
        {descricao ? <span className="block text-xs text-slate-400 dark:text-slate-500">{descricao}</span> : null}
      </span>
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Modal / confirmação                                                 */
/* ------------------------------------------------------------------ */

export function Modal({
  aberto,
  onFechar,
  titulo,
  subtitulo,
  children,
  rodape,
  largura = 'max-w-2xl',
  icone: Icone,
  fecharAoClicarFora = true,
}: {
  aberto: boolean
  onFechar: () => void
  titulo: string
  subtitulo?: string
  children: ReactNode
  rodape?: ReactNode
  largura?: string
  icone?: LucideIcon
  fecharAoClicarFora?: boolean
}) {
  useEffect(() => {
    if (!aberto) return
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = anterior
      window.removeEventListener('keydown', onKey)
    }
  }, [aberto, onFechar])

  if (!aberto) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-3 backdrop-blur-sm sm:p-6 print:hidden dark:bg-black/70">
      <div className="absolute inset-0" onClick={() => fecharAoClicarFora && onFechar()} aria-hidden="true" />
      <div
        className={cn(
          'relative my-4 w-full animate-pop-in rounded-2xl bg-white shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900',
          largura,
        )}
      >
        <div className="flex items-start gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
          {Icone ? (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 via-purple-600 to-indigo-600 text-white shadow-soft">
              <Icone className="h-5 w-5" />
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold text-slate-800 dark:text-slate-100">{titulo}</h2>
            {subtitulo ? <p className="text-sm text-slate-500 dark:text-slate-400">{subtitulo}</p> : null}
          </div>
          <button
            onClick={onFechar}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-x-hidden overflow-y-auto break-words p-4">{children}</div>
        {rodape ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
            {rodape}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function useConfirmacao() {
  const [estado, setEstado] = useState<null | {
    titulo: string
    mensagem: ReactNode
    textoBotao?: string
    resolver: (v: boolean) => void
  }>(null)

  const confirmar = (opcoes: { titulo: string; mensagem: ReactNode; textoBotao?: string }) =>
    new Promise<boolean>((resolve) => setEstado({ ...opcoes, resolver: resolve }))

  const dialog = estado ? (
    <Modal
      aberto
      largura="max-w-md"
      icone={AlertTriangle}
      titulo={estado.titulo}
      onFechar={() => {
        estado.resolver(false)
        setEstado(null)
      }}
      rodape={
        <>
          <Botao
            variante="secundario"
            onClick={() => {
              estado.resolver(false)
              setEstado(null)
            }}
          >
            Cancelar
          </Botao>
          <Botao
            variante="perigo"
            onClick={() => {
              estado.resolver(true)
              setEstado(null)
            }}
          >
            {estado.textoBotao ?? 'Excluir'}
          </Botao>
        </>
      }
    >
      <div className="whitespace-pre-line break-words text-sm text-slate-600 dark:text-slate-300">{estado.mensagem}</div>
    </Modal>
  ) : null

  return { confirmar, dialog }
}

/* ------------------------------------------------------------------ */
/* Diversos                                                            */
/* ------------------------------------------------------------------ */

export function Vazio({
  titulo,
  descricao,
  icone: Icone,
  acao,
}: {
  titulo: string
  descricao?: string
  icone: LucideIcon
  acao?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-white/60 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/60">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500/10 via-purple-500/10 to-indigo-500/10 text-purple-600 dark:text-purple-400">
        <Icone className="h-7 w-7" />
      </div>
      <div>
        <p className="text-base font-bold text-slate-700 dark:text-slate-200">{titulo}</p>
        {descricao ? <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{descricao}</p> : null}
      </div>
      {acao}
    </div>
  )
}

export function Carregando({ texto = 'Carregando...' }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500 dark:text-slate-400">
      <Loader2 className="h-5 w-5 animate-spin text-purple-600 dark:text-purple-400" />
      <span className="text-sm font-medium">{texto}</span>
    </div>
  )
}

export function TituloPagina({
  titulo,
  subtitulo,
  acoes,
  icone: Icone,
}: {
  titulo: string
  subtitulo?: string
  acoes?: ReactNode
  icone?: LucideIcon
}) {
  return (
    <div className="mb-2.5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-2 sm:flex-1">
        {Icone ? (
          <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 via-purple-600 to-indigo-600 text-white shadow-soft sm:flex">
            <Icone className="h-5 w-5" />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-lg font-extrabold tracking-tight text-slate-800 dark:text-slate-100 sm:text-xl">
            {titulo}
          </h1>
          {subtitulo ? <p className="break-words text-[13px] text-slate-500 dark:text-slate-400">{subtitulo}</p> : null}
        </div>
      </div>
      {/* no celular os botões dividem a largura em partes iguais; no computador ficam em linha */}
      {acoes ? (
        <div className="grid auto-cols-fr grid-flow-col items-stretch gap-2 sm:flex sm:flex-wrap sm:items-center">{acoes}</div>
      ) : null}
    </div>
  )
}

/**
 * Linha de botões usada no lugar do título quando a tela está embutida numa
 * aba de outra tela (ex.: Impressões dentro de Relatório).
 */
export function BarraAcoes({ children }: { children: ReactNode }) {
  return <div className="mb-3 flex flex-wrap items-center justify-end gap-2 print:hidden">{children}</div>
}

export function Abas<T extends string>({
  abas,
  ativa,
  onChange,
  acoes,
}: {
  abas: { id: T; label: string; icone?: LucideIcon; contador?: number }[]
  ativa: T
  onChange: (id: T) => void
  /** botões da tela (Novo pedido, Exportar...) ficam na mesma linha das abas */
  acoes?: ReactNode
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-soft sm:inline-flex sm:w-auto sm:flex-wrap sm:gap-1 sm:p-1 dark:border-slate-800 dark:bg-slate-900 dark:shadow-dark-soft">
      {abas.map((aba) => {
        const Icone = aba.icone
        const selecionada = aba.id === ativa
        return (
          <button
            key={aba.id}
            onClick={() => onChange(aba.id)}
            className={cn(
              'inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-extrabold transition active:scale-[0.98] sm:min-h-0 sm:px-4 sm:py-2 sm:text-sm sm:font-bold',
              selecionada
                ? 'bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white shadow-soft'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 sm:bg-transparent dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800',
            )}
          >
            {Icone ? <Icone className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" /> : null}
            <span className="truncate">{aba.label}</span>
            {aba.contador !== undefined ? (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-extrabold sm:px-1.5 sm:text-[10px]',
                  selecionada ? 'bg-white/25' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
                )}
              >
                {aba.contador}
              </span>
            ) : null}
          </button>
        )
      })}
      </div>
      {acoes ? <div className="ml-auto flex flex-wrap items-center gap-2">{acoes}</div> : null}
    </div>
  )
}

/**
 * Filtros compactos (bolinhas) usados dentro de uma tela para separar as
 * etapas da fila, tipos de entrega e afins.
 */
export function Pilulas<T extends string>({
  itens,
  ativo,
  onChange,
  className,
}: {
  itens: { id: T; label: string; contador?: number }[]
  ativo: T
  onChange: (id: T) => void
  className?: string
}) {
  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center',
        /* número ímpar de filtros: o último ocupa a linha toda no celular */
        '[&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1',
        className,
      )}
    >
      {itens.map((item) => {
        const selecionado = item.id === ativo
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-extrabold transition active:scale-[0.98] sm:min-h-0 sm:justify-start sm:rounded-full sm:px-3.5 sm:py-1.5 sm:text-xs',
              selecionado
                ? 'border-transparent bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white shadow-soft'
                : 'border-slate-200 bg-white text-slate-700 hover:border-purple-200 hover:text-purple-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-purple-300',
            )}
          >
            {item.label}
            {item.contador !== undefined ? (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-black sm:px-1.5 sm:text-[10px]',
                  selecionado ? 'bg-white/25' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                )}
              >
                {item.contador}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function Toaster() {
  const { toasts, fecharToast } = useStore()
  if (!toasts.length) return null
  return (
    <div className="pointer-events-none fixed bottom-20 left-3 right-3 z-[60] flex max-w-full flex-col gap-2 sm:bottom-4 sm:left-auto sm:right-4 sm:w-[360px] print:hidden">
      {toasts.map((t) => {
        const Icone = t.tipo === 'erro' ? XCircle : t.tipo === 'info' ? Info : CheckCircle2
        const cor =
          t.tipo === 'erro'
            ? 'from-rose-500 to-red-600'
            : t.tipo === 'info'
              ? 'from-sky-500 to-blue-600'
              : 'from-emerald-500 to-green-600'
        return (
          <button
            key={t.id}
            onClick={() => fecharToast(t.id)}
            className="pointer-events-auto flex w-full animate-fade-in-up items-start gap-3 overflow-hidden rounded-xl border border-slate-100 bg-white p-3 text-left shadow-hover dark:border-slate-800 dark:bg-slate-900"
          >
            <span
              className={cn(
                'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white',
                cor,
              )}
            >
              <Icone className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 break-words text-sm font-medium leading-snug text-slate-700 dark:text-slate-200">
              {t.texto}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function BarraBusca({
  valor,
  onChange,
  placeholder,
  className,
}: {
  valor: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div className={cn('relative', className)}>
      <svg
        className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-14 w-full rounded-2xl border border-slate-200 bg-white pl-12 pr-4 text-base text-slate-800 shadow-soft outline-none transition placeholder:text-slate-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:shadow-dark-soft dark:focus:border-purple-500 dark:focus:ring-purple-500/20"
      />
    </div>
  )
}

/** Ícone de chave/senha usado no cadeado do painel */
export { AlertTriangle }
