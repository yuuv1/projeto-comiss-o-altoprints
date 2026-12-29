import { BarChart3, CheckCircle2, ClipboardList, Filter, Layers, PackageCheck, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { memo, useCallback, useDeferredValue, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PedidoCartao, useAcoesPedido } from '../components/pedido'
import { BarraBusca, Botao, Cartao, CartaoResumo, Pilulas, TituloPagina, Vazio, cn } from '../components/ui'
import { useAuth } from '../lib/auth'
import { moeda, numeroBR } from '../lib/format'
import { useStore } from '../lib/store'
import {
  combinaFiltro,
  FILTROS_FILA,
  rendimentoDoTipo,
  rotuloTipoDtf,
  TIPOS_DTF_FILTRO,
  type FiltroFila,
  type PassoFila,
  type Pedido,
  type TipoDtfFiltro,
} from '../lib/types'

/** dispara a ação sem deixar erro solto (o aviso do modo visualização já aparece) */
const disparar = (promessa: Promise<unknown>) => {
  void promessa.catch(() => {})
}

/**
 * Uma linha da lista. É memorizada: trocar o filtro só monta/desmonta as linhas
 * que entram ou saem, e não redesenha as que continuam na tela.
 * `content-visibility` deixa o navegador calcular layout e pintura só do que aparece.
 */
const LinhaPedido = memo(function LinhaPedido({
  pedido,
  aoEditar,
  aoExcluir,
  aoPasso,
}: {
  pedido: Pedido
  aoEditar: (p: Pedido) => void
  aoExcluir: (p: Pedido) => void
  aoPasso: (p: Pedido, passo: PassoFila) => void
}) {
  return (
    /* o recorte de pintura do content-visibility cortaria a sombra: a folga de 16px fica por fora do layout (margem negativa) */
    <div className="-mx-4 -my-4 px-4 py-4 [content-visibility:auto] [contain-intrinsic-size:auto_202px]">
      <PedidoCartao
        pedido={pedido}
        mostrarVendedor
        mostrarValor
        onPasso={(passo) => aoPasso(pedido, passo)}
        acoes={
          <>
            <Botao tamanho="sm" variante="secundario" icone={Pencil} onClick={() => aoEditar(pedido)}>
              Editar
            </Botao>
            <Botao
              tamanho="sm"
              variante="ghost"
              className="text-rose-500 hover:bg-rose-50"
              icone={Trash2}
              onClick={() => aoExcluir(pedido)}
            >
              Excluir
            </Botao>
          </>
        }
      />
    </div>
  )
})

/**
 * Pedidos — catálogo de filas já feitas e pagas.
 */
export default function Pedidos() {
  const { db, nomeVendedor } = useStore()
  const { ehProprietario } = useAuth()
  const acoes = useAcoesPedido()
  const navegar = useNavigate()
  const [busca, setBusca] = useState('')
  const [parametros, setParametros] = useSearchParams()
  const vendedorFiltro = parametros.get('vendedor') ?? ''
  const [filtro, setFiltro] = useState<FiltroFila>(() => {
    const pedido = parametros.get('filtro')
    return FILTROS_FILA.some((f) => f.id === pedido) ? (pedido as FiltroFila) : 'todas'
  })

  /** tira o filtro de vendedor da barra de endereço (volta a ver todo mundo) */
  const limparVendedor = () => {
    const novos = new URLSearchParams(parametros)
    novos.delete('vendedor')
    setParametros(novos, { replace: true })
  }

  /*
   * A equipe vê o quadro inteiro de filas (é uma loja só, sem login de
   * funcionário). Qualquer pessoa pode excluir uma fila — a exclusão pede
   * confirmação, apaga os arquivos de arte junto e não pode ser desfeita.
   */
  const meus = useMemo(() => {
    const base = db.pedidos
    return vendedorFiltro ? base.filter((p) => p.vendedor_id === vendedorFiltro) : base
  }, [db.pedidos, vendedorFiltro])

  const pedidos = useMemo(() => [...meus].sort((a, b) => b.numero - a.numero), [meus])

  const contagem = useMemo(
    () => Object.fromEntries(FILTROS_FILA.map((f) => [f.id, pedidos.filter((p) => combinaFiltro(p, f.id)).length])),
    [pedidos],
  ) as Record<FiltroFila, number>

  /*
   * A lista usa o filtro “adiado”: o botão clicado muda de cor na hora e a lista
   * é recalculada logo depois, sem travar o toque.
   */
  const filtroLista = useDeferredValue(filtro)
  const daEtapa = useMemo(() => pedidos.filter((p) => combinaFiltro(p, filtroLista)), [filtroLista, pedidos])

  /** quanto cada tipo já rendeu (só filas concluídas) — aparece nos cartões e no painel do filtro */
  const rendeuTextil = useMemo(() => rendimentoDoTipo(pedidos, 'textil'), [pedidos])
  const rendeuUv = useMemo(() => rendimentoDoTipo(pedidos, 'uv'), [pedidos])

  /** tipo que o filtro atual mostra (DTF Têxtil, DTF UV ou os dois juntos) */
  const tipoDoFiltro: TipoDtfFiltro = filtro === 'textil' || filtro === 'uv' ? filtro : 'todos'
  const rendeuTodos = useMemo(() => rendimentoDoTipo(pedidos, 'todos'), [pedidos])
  const rendeuDoFiltro = tipoDoFiltro === 'uv' ? rendeuUv : tipoDoFiltro === 'textil' ? rendeuTextil : rendeuTodos
  const rotuloDoFiltro = TIPOS_DTF_FILTRO.find((t) => t.id === tipoDoFiltro)?.label ?? ''

  /** abre o relatório já no tipo que está selecionado aqui (mesma separação na tela e no CSV/PDF) */
  const irParaRelatorio = () => navegar(`/relatorio?tipo=${tipoDoFiltro}`)

  const filtrados = useMemo(() => {
    const t = busca.trim().toLowerCase()
    if (!t) return daEtapa
    return daEtapa.filter((p) =>
      [p.cliente_nome, String(p.numero), `#${p.numero}`, rotuloTipoDtf(p.tipo_dtf), p.descricao, p.cidade, p.observacoes]
        .join(' ')
        .toLowerCase()
        .includes(t),
    )
  }, [busca, daEtapa])

  const resumo = useMemo(
    () => ({
      metragem: daEtapa.reduce((s, p) => s + Number(p.metragem || 0), 0),
      valor: daEtapa.reduce((s, p) => s + Number(p.valor || 0), 0),
    }),
    [daEtapa],
  )

  /*
   * Funções estáveis para as linhas memorizadas: chamam sempre a versão mais
   * recente das ações (por isso não entram na lista de dependências).
   */
  const acoesRef = useRef(acoes)
  acoesRef.current = acoes
  const aoEditar = useCallback((p: Pedido) => acoesRef.current.editar(p), [])
  const aoExcluir = useCallback((p: Pedido) => disparar(acoesRef.current.pedirExclusao(p)), [])
  const aoPasso = useCallback((p: Pedido, passo: PassoFila) => disparar(acoesRef.current.alternarPasso(p, passo)), [])

  const ajuda = FILTROS_FILA.find((f) => f.id === filtroLista)?.ajuda ?? ''

  return (
    <>
      <TituloPagina
        icone={ClipboardList}
        titulo="Pedidos"
        subtitulo="Catálogo de filas já feitas e pagas — separadas entre DTF Têxtil e DTF UV."
        acoes={
          <Botao icone={Plus} onClick={() => navegar('/pedido/novo')}>
            Registrar fila
          </Botao>
        }
      />

      {!ehProprietario ? (
        <p className="mb-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
          Você está usando o sistema <b>sem login</b>. Ao registrar uma fila, escolha o <b>seu nome</b> e o <b>tipo de DTF (Têxtil ou UV)</b> — eles ficam gravados no pedido e entram no relatório de comissão.
        </p>
      ) : null}

      {vendedorFiltro ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-800 dark:border-purple-900 dark:bg-purple-950/40 dark:text-purple-200">
          <Filter className="h-4 w-4" />
          Mostrando só os pedidos de <b>{nomeVendedor(vendedorFiltro)}</b>
          <button
            onClick={limparVendedor}
            className="ml-auto rounded-lg border border-purple-300 bg-white px-2 py-1 text-[11px] font-bold text-purple-700 transition hover:bg-purple-100 dark:border-purple-800 dark:bg-slate-900 dark:text-purple-300"
          >
            Ver todos os vendedores
          </button>
        </div>
      ) : null}

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CartaoResumo
          titulo="Concluídas"
          valor={contagem.todas}
          icone={CheckCircle2}
          gradiente="from-emerald-500 to-green-600"
          sub="filas feitas e pagas"
        />
        <CartaoClicavel ativo={filtro === 'textil'} onClick={() => setFiltro('textil')} label="Mostrar só DTF Têxtil">
          <CartaoResumo
            titulo="DTF Têxtil"
            valor={contagem.textil}
            icone={Layers}
            gradiente="from-pink-500 to-purple-600"
            sub={`Lucro bruto: ${moeda(rendeuTextil.faturamento)}`}
            quebrarSub
          />
        </CartaoClicavel>
        <CartaoClicavel ativo={filtro === 'uv'} onClick={() => setFiltro('uv')} label="Mostrar só DTF UV">
          <CartaoResumo
            titulo="DTF UV"
            valor={contagem.uv}
            icone={Sparkles}
            gradiente="from-indigo-500 to-blue-600"
            sub={`Lucro bruto: ${moeda(rendeuUv.faturamento)}`}
            quebrarSub
          />
        </CartaoClicavel>
        <CartaoResumo
          titulo="Entregues"
          valor={contagem.entregue}
          icone={PackageCheck}
          gradiente="from-violet-500 to-indigo-600"
          sub="recebidas pelo cliente"
        />
      </div>

      <Pilulas<FiltroFila>
        className="mb-3"
        ativo={filtro}
        onChange={setFiltro}
        itens={FILTROS_FILA.map((f) => ({ id: f.id, label: f.label, contador: contagem[f.id] }))}
      />

      <BarraBusca
        className="mb-3"
        valor={busca}
        onChange={setBusca}
        placeholder="Buscar por cliente, nº da fila, descrição ou cidade..."
      />

      <Cartao hover={false} className="mb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 sm:flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Lucro bruto — {rotuloDoFiltro}
            </p>
            <p className="break-words text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400">
              {moeda(rendeuDoFiltro.faturamento)}
            </p>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {rendeuDoFiltro.filas} fila{rendeuDoFiltro.filas === 1 ? '' : 's'} concluída{rendeuDoFiltro.filas === 1 ? '' : 's'} •{' '}
              {numeroBR(rendeuDoFiltro.metragem)} m (só as concluídas entram no relatório)
            </p>
          </div>
          <Botao
            tamanho="sm"
            variante="secundario"
            icone={BarChart3}
            onClick={irParaRelatorio}
            className="w-full sm:w-auto"
          >
            {tipoDoFiltro === 'todos' ? 'Ver relatório (todos os tipos)' : `Ver relatório só de ${rotuloDoFiltro.replace('Só ', '')}`}
          </Botao>
        </div>
      </Cartao>

      <p className="mb-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
        {ajuda} {filtrados.length} fila{filtrados.length === 1 ? '' : 's'}
        {busca ? ' encontrada(s)' : ''} • {numeroBR(resumo.metragem)} m • {moeda(resumo.valor)}
      </p>

      {filtrados.length === 0 ? (
        <Vazio
          icone={filtroLista === 'entregue' ? PackageCheck : ClipboardList}
          titulo={busca ? 'Nenhuma fila encontrada' : filtroLista === 'todas' ? 'Nenhuma fila registrada ainda' : 'Nada por aqui'}
          descricao={busca ? 'Tente buscar por outro termo.' : ajuda}
          acao={
            !busca && filtroLista === 'todas' ? (
              <Botao icone={Plus} onClick={() => navegar('/pedido/novo')}>
                Registrar fila
              </Botao>
            ) : undefined
          }
        />
      ) : (
        /* flex + gap (e não space-y): o seletor de irmãos do space-y obrigava o navegador a reestilizar toda a lista a cada troca */
        <div className={cn('flex flex-col gap-3', 'animate-fade-in-up')}>
          {filtrados.map((p) => (
            <LinhaPedido key={p.id} pedido={p} aoEditar={aoEditar} aoExcluir={aoExcluir} aoPasso={aoPasso} />
          ))}
        </div>
      )}

      {acoes.dialog}
    </>
  )
}

/** cartão de resumo que também funciona como filtro (clicar mostra só aquele tipo) */
function CartaoClicavel({
  ativo,
  onClick,
  label,
  children,
}: {
  ativo: boolean
  onClick: () => void
  label: string
  children: ReactNode
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={ativo}
      aria-label={label}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
      className={cn(
        'cursor-pointer rounded-2xl transition active:scale-[0.99]',
        ativo ? 'ring-2 ring-purple-500 ring-offset-2 dark:ring-offset-slate-950' : 'hover:ring-1 hover:ring-purple-200',
      )}
    >
      {children}
    </div>
  )
}
