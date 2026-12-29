import {
  ArrowLeft,
  Calculator,
  Download,
  FileText,
  Image as ImageIcon,
  Package,
  Paperclip,
  Pencil,
  Plus,
  Save,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AreaTexto,
  Botao,
  Campo,
  Cartao,
  Entrada,
  Etiqueta,
  Selecao,
  TituloPagina,
  cn,
  useConfirmacao,
} from '../components/ui'
import { arquivoEhImagem, baixarArquivo, tamanhoLegivel, urlDoArquivo } from '../lib/files'
import { regraDoPedido, regrasDaConfig } from '../lib/comissao'
import { vendedoresAtivosAtual } from '../lib/equipe-inicial'
import { dataBR, hojeISO, moeda, metros, numeroBR, paraInputDate, percentualBR } from '../lib/format'
import {
  calcularValor,
  calcularValorPorMetro,
  deMetros,
  faixaRotulo,
  faixasDoTipo,
  paraMetros,
  precoMetro,
  valorPorMetro,
  type UnidadeMetragem,
} from '../lib/pricing'
import { useAuth } from '../lib/auth'
import { guardarUltimoFuncionario, ultimoFuncionario } from '../lib/funcionario'
import { useStore } from '../lib/store'
import {
  ESTADOS,
  FORMAS_PAGAMENTO,
  LABEL_ENTREGA,
  LABEL_TIPO_DTF,
  pedidoVazio,
  rotuloTipoDtf,
  TIPOS_DTF,
  type Arquivo,
  type Pedido,
  type TipoDtf,
  type ValorModo,
} from '../lib/types'
import { EtiquetaEntrega } from '../components/StatusBadges'

/* --------------------------- modos de valor --------------------------- */

/**
 * Como o valor da fila é definido:
 *  • Tabela      — pela tabela de preço do tipo de DTF (ou o valor especial do cliente)
 *  • Metro manual — “valor de metragem manual”: o preço do metro desta fila
 *  • Total manual — o valor total digitado à mão
 */
const MODOS_VALOR: { id: ValorModo; label: string; ajuda: string }[] = [
  {
    id: 'auto',
    label: 'Tabela',
    ajuda: 'Valor pela tabela de preço do tipo de DTF (ou pelo valor especial do cliente).',
  },
  {
    id: 'metro',
    label: 'Metro manual',
    ajuda: 'Valor de metragem manual: você digita o preço do metro desta fila e o total sai da metragem.',
  },
  { id: 'manual', label: 'Total manual', ajuda: 'Você digita o valor total da fila.' },
]

/* ------------------------------ arquivos ------------------------------ */

function LinhaArquivo({
  arquivo,
  onExcluir,
}: {
  arquivo: Arquivo
  onExcluir: (a: Arquivo) => void
}) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    let criado: string | null = null
    urlDoArquivo(arquivo).then((u) => {
      if (!vivo) return
      if (u?.startsWith('blob:')) criado = u
      setUrl(u)
    })
    return () => {
      vivo = false
      if (criado) URL.revokeObjectURL(criado)
    }
  }, [arquivo])

  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
        {arquivoEhImagem(arquivo) && url ? (
          <img src={url} alt={arquivo.nome} className="h-full w-full object-cover" />
        ) : (
          <FileText className="h-5 w-5 text-purple-500" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-700">{arquivo.nome}</p>
        <p className="text-[11px] text-slate-400">
          {tamanhoLegivel(arquivo.tamanho)} • {dataBR(arquivo.created_at)}
        </p>
      </div>
      <Botao tamanho="sm" variante="secundario" icone={Download} onClick={() => baixarArquivo(arquivo)}>
        Baixar
      </Botao>
      <Botao
        tamanho="sm"
        variante="ghost"
        className="text-rose-500 hover:bg-rose-50"
        icone={Trash2}
        onClick={() => onExcluir(arquivo)}
      >
        Excluir
      </Botao>
    </div>
  )
}

/* -------------------------------- página ------------------------------- */

export default function PedidoForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navegar = useNavigate()
  const { db, salvarPedido, excluirPedido, excluirArquivoDoPedido, avisar, nomeVendedor } = useStore()
  const { ehProprietario } = useAuth()
  const { confirmar, dialog } = useConfirmacao()
  const novo = !id
  const existente = useMemo(() => db.pedidos.find((p) => p.id === id), [db.pedidos, id])

  /*
   * Sem login de funcionário: quem está no balcão cria e ajusta a fila.
   * Qualquer pessoa pode excluir uma fila — a exclusão pede confirmação,
   * apaga os arquivos de arte junto e não pode ser desfeita.
   */
  const somenteLeitura = false
  const podeExcluir = true

  const [form, setForm] = useState<Omit<Pedido, 'id'>>(() => ({ ...pedidoVazio() }))
  const [tipoDtfEscolhido, setTipoDtfEscolhido] = useState<TipoDtf | ''>('')
  const [metragemTxt, setMetragemTxt] = useState('')
  /** metros ou centímetros (o UV é comprado em centímetros) */
  const [unidade, setUnidade] = useState<UnidadeMetragem>('m')
  const [valorTxt, setValorTxt] = useState('')
  /** preço do metro digitado à mão (quando a fila usa "Metro manual") */
  const [valorMetroTxt, setValorMetroTxt] = useState('')
  const [arquivosNovos, setArquivosNovos] = useState<File[]>([])
  const [salvando, setSalvando] = useState(false)
  const [lendoComprovante, setLendoComprovante] = useState(false)
  /**
   * O formulário mostra só o essencial. Datas, observações, entrega e
   * comprovante ficam em "Mais opções" — e abrem sozinhos quando o pedido já
   * tem algum desses dados preenchidos.
   */
  const [extrasAberto, setExtrasAberto] = useState(false)
  const inputArquivos = useRef<HTMLInputElement>(null)
  const inputComprovante = useRef<HTMLInputElement>(null)

  // carrega os dados quando abre um pedido existente (uma vez por pedido)
  const carregado = useRef<string | null>(null)
  useEffect(() => {
    const chave = existente?.id ?? 'novo'
    if (carregado.current === chave) return
    carregado.current = chave
    if (existente) {
      const { id: _id, ...resto } = existente
      setForm(resto)
      setTipoDtfEscolhido(existente.tipo_dtf === 'uv' ? 'uv' : 'textil')
      // pedido já gravado está em metros; o campo abre em metros também
      setUnidade('m')
      setMetragemTxt(existente.metragem ? String(existente.metragem).replace('.', ',') : '')
      setValorTxt(String(existente.valor ?? ''))
      setValorMetroTxt(existente.valor_metro_manual ? String(existente.valor_metro_manual).replace('.', ',') : '')
    } else if (novo) {
      setForm({
        ...pedidoVazio(),
        // já vem com o nome de quem usou o sistema pela última vez neste aparelho
        vendedor_id: params.get('vendedor') ?? ultimoFuncionario(),
      })
      setTipoDtfEscolhido('')
      setUnidade(db.configuracoes.uv_unidade_padrao === 'm' ? 'm' : 'cm')
      setMetragemTxt('')
      setValorTxt('')
      setValorMetroTxt('')
    }
  }, [db.configuracoes.uv_unidade_padrao, existente, novo, params])

  const set = (patch: Partial<Omit<Pedido, 'id'>>) => setForm((f) => ({ ...f, ...patch }))

  const clienteVinculado = useMemo(
    () => db.clientes.find((c) => c.nome.trim().toLowerCase() === form.cliente_nome.trim().toLowerCase()),
    [db.clientes, form.cliente_nome],
  )
  const valorEspecial = clienteVinculado?.valor_especial_metro ?? null
  /** o que foi digitado (metros ou centímetros) e o mesmo valor em metros */
  const quantidadeDigitada = Number(String(metragemTxt).replace(',', '.')) || 0
  const metrosNum = paraMetros(quantidadeDigitada, unidade)
  /** tabela de preços do tipo escolhido (DTF UV tem a dele: 159,90 até 10 m, 149,90 acima) */
  const faixasPreco = faixasDoTipo(tipoDtfEscolhido === 'uv' ? 'uv' : 'textil', db.configuracoes)
  const valorAuto = calcularValor(metrosNum, valorEspecial, faixasPreco)
  /** preço do metro digitado à mão nesta fila ("Metro manual") */
  const valorMetroManual = Number(String(valorMetroTxt).replace(',', '.')) || 0
  const valorFinal =
    form.valor_modo === 'auto'
      ? valorAuto
      : form.valor_modo === 'metro'
        ? calcularValorPorMetro(metrosNum, valorMetroManual)
        : Number(String(valorTxt).replace(',', '.')) || 0
  /** preço do metro que a tabela (ou o valor especial do cliente) manda */
  const precoTabela = valorEspecial && valorEspecial > 0 ? valorEspecial : precoMetro(metrosNum, faixasPreco)
  /**
   * Valor do metro REALMENTE praticado nesta fila (é o que a comissão usa).
   * Antes, a tela mostrava o preço da tabela — e quando o valor da fila era
   * outro (valor especial, metro manual ou total digitado), a informação
   * ficava errada (ex.: fila de R$ 59,90 aparecia com R$ 54,90/m).
   */
  const valorMetroPraticado = valorPorMetro({
    metragem: metrosNum,
    valor: valorFinal,
    valor_metro_manual: form.valor_modo === 'metro' ? valorMetroManual : null,
  })
  /** de onde vem o valor mostrado (para a pessoa não se perder) */
  const origemValor =
    form.valor_modo === 'metro'
      ? 'valor de metragem manual desta fila'
      : form.valor_modo === 'manual'
        ? 'valor total digitado à mão'
        : valorEspecial && valorEspecial > 0
          ? `valor especial do cliente (${moeda(valorEspecial)}/m)`
          : `tabela do proprietário (${moeda(precoTabela)}/m)`
  const ehUv = tipoDtfEscolhido === 'uv'
  const regrasComissao = regrasDaConfig(db.configuracoes)
  /** mesma regra que o relatório usa: valor do metro (vigente) ou metragem (histórico) */
  const percentualComissao = useMemo(
    () =>
      regraDoPedido(
        {
          metragem: metrosNum,
          valor: valorFinal,
          valor_metro_manual: form.valor_modo === 'metro' ? valorMetroManual : null,
          tipo_dtf: ehUv ? 'uv' : 'textil',
          data_pagamento: form.data_pagamento || null,
          data_pedido: form.data_pedido,
          created_at: form.created_at,
        },
        regrasComissao,
      ).percentual,
    [
      ehUv,
      form.created_at,
      form.data_pagamento,
      form.data_pedido,
      form.valor_modo,
      metrosNum,
      regrasComissao,
      valorFinal,
      valorMetroManual,
    ],
  )

  /** Troca a forma de calcular o valor da fila */
  const trocarModoValor = (modo: ValorModo) => {
    if (modo === form.valor_modo) return
    if (modo === 'metro') {
      // já começa com o preço por metro que está valendo agora nesta fila
      const atual = valorMetroManual > 0 ? valorMetroManual : valorMetroPraticado
      setValorMetroTxt(atual > 0 ? String(atual).replace('.', ',') : '')
      set({ valor_modo: 'metro' })
      return
    }
    if (modo === 'manual' && !valorTxt && valorFinal > 0) setValorTxt(valorFinal.toFixed(2).replace('.', ','))
    set({ valor_modo: modo })
  }

  const arquivosDoPedido = useMemo(
    () => db.arquivos.filter((a) => a.pedido_id === existente?.id),
    [db.arquivos, existente?.id],
  )

  /** o pedido já tem dados de entrega/observação? então as opções abrem abertas */
  const temDadosExtras = Boolean(
    existente &&
      (existente.endereco ||
        existente.codigo_rastreio ||
        existente.retirado_por ||
        existente.observacoes ||
        existente.data_envio ||
        existente.data_entrega),
  )
  const mostrarExtras = extrasAberto || temDadosExtras

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tipoDtfEscolhido) {
      avisar('Escolha o tipo de DTF (DTF Têxtil ou DTF UV).', 'erro')
      return
    }
    if (form.valor_modo === 'metro') {
      if (metrosNum <= 0) {
        avisar('Informe a metragem da fila para usar o valor de metragem manual.', 'erro')
        return
      }
      if (valorMetroManual <= 0) {
        avisar('Informe o valor do metro desta fila.', 'erro')
        return
      }
    }
    setSalvando(true)
    try {
      const dataRegistro = paraInputDate(form.data_pedido) || hojeISO()
      await salvarPedido(
        {
          ...form,
          tipo_dtf: tipoDtfEscolhido,
          estagio: 'concluido',
          pago: true,
          data_pagamento: form.data_pagamento || dataRegistro,
          metragem: metrosNum || null,
          valor: valorFinal,
          valor_metro_manual: form.valor_modo === 'metro' ? valorMetroManual : null,
        },
        existente?.id,
        arquivosNovos,
      )
      if (form.vendedor_id) guardarUltimoFuncionario(form.vendedor_id)
      setArquivosNovos([])
      navegar('/pedidos')
    } catch (err) {
      avisar((err as Error).message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  const excluir = async () => {
    if (!existente) return
    const ok = await confirmar({
      titulo: `Excluir o pedido #${existente.numero}?`,
      mensagem: 'O pedido e os arquivos de arte serão apagados definitivamente.',
    })
    if (ok) {
      await excluirPedido(existente.id)
      navegar('/pedidos')
    }
  }

  /* --------------------- leitura de comprovante com IA -------------------- */

  const lerComprovante = async (file: File) => {
    const chave = db.configuracoes.openai_key?.trim()
    if (!chave) {
      avisar('Configure a chave da IA em Configurações para usar o leitor de comprovantes.', 'erro')
      return
    }
    setLendoComprovante(true)
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const leitor = new FileReader()
        leitor.onload = () => resolve(String(leitor.result))
        leitor.onerror = () => reject(new Error('Não foi possível ler o arquivo.'))
        leitor.readAsDataURL(file)
      })

      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${chave}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Você lê comprovantes de pagamento brasileiros (Pix, cartão, transferência). Responda SOMENTE com JSON no formato {"cliente": string, "valor": number, "data": "YYYY-MM-DD", "forma_pagamento": string}. Se não encontrar um campo, use string vazia ou 0.',
            },
            {
              role: 'user',
              content: [
                { type: 'text', text: 'Extraia o nome do pagador, o valor, a data e a forma de pagamento.' },
                { type: 'image_url', image_url: { url: base64 } },
              ],
            },
          ],
        }),
      })

      if (!resp.ok) throw new Error(`A IA respondeu com erro (${resp.status}). Confira a chave configurada.`)
      const dados = await resp.json()
      const texto = dados?.choices?.[0]?.message?.content ?? '{}'
      const info = JSON.parse(texto) as { cliente?: string; valor?: number; data?: string; forma_pagamento?: string }

      set({
        cliente_nome: info.cliente?.trim() || form.cliente_nome,
        pago: true,
        data_pagamento: info.data || hojeISO(),
        forma_pagamento: info.forma_pagamento || form.forma_pagamento,
      })
      if (info.valor) {
        setValorTxt(String(info.valor))
        set({ valor_modo: 'manual' })
      }
      avisar('Comprovante lido! Confira os dados antes de salvar.')
    } catch (err) {
      avisar(`Não foi possível ler o comprovante: ${(err as Error).message}`, 'erro')
    } finally {
      setLendoComprovante(false)
    }
  }

  const bloquear = (conteudo: React.ReactNode) => (somenteLeitura ? <fieldset disabled>{conteudo}</fieldset> : conteudo)

  return (
    <form onSubmit={enviar}>
      <TituloPagina
        icone={Package}
        titulo={existente ? `Pedido #${existente.numero}` : 'Novo pedido'}
        subtitulo={
          existente
            ? `Criado em ${dataBR(existente.created_at)} • ${nomeVendedor(existente.vendedor_id)}`
            : 'O número do pedido é gerado automaticamente.'
        }
        acoes={
          <>
            <Botao variante="secundario" icone={ArrowLeft} onClick={() => navegar(-1)} type="button">
              Voltar
            </Botao>
            {existente && podeExcluir ? (
              <Botao variante="perigo" icone={Trash2} onClick={excluir} type="button">
                Excluir
              </Botao>
            ) : null}
            {!somenteLeitura ? (
              <Botao icone={Save} type="submit" carregando={salvando}>
                {existente ? 'Salvar alterações' : 'Criar pedido'}
              </Botao>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* ------------------------- coluna principal ------------------------ */}
        <div className="space-y-4 lg:col-span-2">
          <Cartao>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-800 dark:text-slate-100">
                <Pencil className="h-4 w-4 text-purple-600 dark:text-purple-400" /> Dados do pedido
              </h3>
              <button
                type="button"
                onClick={() => setExtrasAberto((v) => !v)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 transition hover:border-purple-200 hover:text-purple-700 sm:min-h-0 sm:px-3 sm:py-1.5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-purple-300"
                title="Datas, observações, entrega e comprovante"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {mostrarExtras ? 'Menos opções' : 'Mais opções'}
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                label="Cliente"
                obrigatorio
                dica={
                  clienteVinculado
                    ? `Cliente cadastrado${valorEspecial ? ` • valor especial de ${moeda(valorEspecial)}/m` : ''}`
                    : form.cliente_nome.trim()
                      ? 'Nome novo: o cliente será cadastrado junto com a fila.'
                      : 'Escolha um cliente da lista ou escreva um nome novo.'
                }
                className="sm:col-span-2"
              >
                <Entrada
                  value={form.cliente_nome}
                  onChange={(e) => set({ cliente_nome: e.target.value })}
                  placeholder="Nome do cliente"
                  list="lista-clientes"
                  required
                />
                <datalist id="lista-clientes">
                  {db.clientes.map((c) => (
                    <option key={c.id} value={c.nome} />
                  ))}
                </datalist>
              </Campo>

              <Campo
                label={ehProprietario ? 'Funcionário responsável' : 'Seu nome (funcionário)'}
                obrigatorio
                dica={
                  ehProprietario
                    ? 'É este nome que entra no relatório de comissão.'
                    : 'Escolha o seu nome — ele fica gravado no pedido e entra na sua comissão.'
                }
              >
                <Selecao
                  value={form.vendedor_id}
                  onChange={(e) => set({ vendedor_id: e.target.value })}
                  required
                >
                  <option value="">{ehProprietario ? 'Selecione o funcionário' : 'Escolha o seu nome'}</option>
                  {vendedoresAtivosAtual(db.vendedores, db.pedidos)
                    .concat(
                      form.vendedor_id &&
                        !vendedoresAtivosAtual(db.vendedores, db.pedidos).some((v) => v.id === form.vendedor_id)
                        ? db.vendedores.filter((v) => v.id === form.vendedor_id)
                        : [],
                    )
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nome}
                      </option>
                    ))}
                </Selecao>
              </Campo>

              <Campo label="Data da fila" dica="Já vem com o dia de hoje.">
                <Entrada
                  type="date"
                  value={paraInputDate(form.data_pedido)}
                  onChange={(e) =>
                    set({ data_pedido: e.target.value ? new Date(`${e.target.value}T12:00:00`).toISOString() : form.data_pedido })
                  }
                />
              </Campo>

              <Campo
                label="Tipo de DTF"
                obrigatorio
                dica="Obrigatório — selecione se esta fila é DTF Têxtil ou DTF UV."
                className="sm:col-span-2"
              >
                <div className="grid grid-cols-2 gap-2.5">
                  {TIPOS_DTF.map((tipo) => {
                    const ativo = tipoDtfEscolhido === tipo
                    return (
                      <button
                        type="button"
                        key={tipo}
                        onClick={() => {
                          setTipoDtfEscolhido(tipo)
                          set({ tipo_dtf: tipo })
                          // UV é vendido em centímetros: já abre nessa unidade
                          setUnidade(tipo === 'uv' ? (db.configuracoes.uv_unidade_padrao === 'm' ? 'm' : 'cm') : 'm')
                        }}
                        className={cn(
                          'min-h-[46px] rounded-xl border px-3 py-2.5 text-sm font-extrabold transition active:scale-[0.98]',
                          ativo
                            ? 'border-transparent bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white shadow-soft'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-purple-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
                        )}
                      >
                        {LABEL_TIPO_DTF[tipo]}
                      </button>
                    )
                  })}
                </div>
              </Campo>

              <Campo label="Descrição" className="sm:col-span-2">
                <AreaTexto
                  value={form.descricao}
                  onChange={(e) => set({ descricao: e.target.value })}
                  placeholder="Ex.: 755+220, arte frente e costas..."
                />
              </Campo>

              <Campo
                label={unidade === 'cm' ? 'Metragem (centímetros)' : 'Metragem (metros)'}
                dica={
                  metrosNum > 0
                    ? `${
                        valorEspecial && valorEspecial > 0
                          ? `valor especial do cliente (${moeda(valorEspecial)}/m)`
                          : `faixa ${faixaRotulo(metrosNum, faixasPreco)} — ${moeda(precoTabela)}/m`
                      } • ${metrosNum.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m`
                    : `${
                        ehUv ? 'Tabela DTF UV' : 'Tabela do proprietário'
                      }: ${(faixasPreco ?? []).map((f) => `${f.rotulo} ${moeda(f.valor)}`).join(' • ')}`
                }
              >
                <div className="flex gap-2">
                  <Entrada
                    className="flex-1"
                    value={metragemTxt}
                    onChange={(e) => {
                      const texto = e.target.value.replace(/[^\d.,]/g, '')
                      // quem troca a unidade com o campo preenchido vê o valor convertido
                      setMetragemTxt(texto)
                    }}
                    placeholder={unidade === 'cm' ? 'Ex.: 145' : 'Ex.: 1,45'}
                    inputMode="decimal"
                  />
                  <div className="flex shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                    {(['m', 'cm'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => {
                          if (u === unidade) return
                          const atual = Number(String(metragemTxt).replace(',', '.')) || 0
                          const emMetros = paraMetros(atual, unidade)
                          setUnidade(u)
                          setMetragemTxt(
                            emMetros > 0
                              ? u === 'cm'
                                ? String(Math.round(emMetros * 100))
                                : String(emMetros).replace('.', ',')
                              : '',
                          )
                        }}
                        className={cn(
                          'px-3 text-xs font-black uppercase transition',
                          unidade === u
                            ? 'bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white'
                            : 'bg-white text-slate-500 hover:text-purple-700 dark:bg-slate-800 dark:text-slate-300',
                        )}
                        title={u === 'm' ? 'Digitar em metros' : 'Digitar em centímetros'}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                {unidade === 'cm' && quantidadeDigitada > 0 ? (
                  <p className="mt-1 text-xs font-semibold text-purple-600 dark:text-purple-400">
                    {quantidadeDigitada.toLocaleString('pt-BR')} cm = {metrosNum.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m
                  </p>
                ) : null}
              </Campo>

              <Campo
                label="Valor do pedido"
                dica={
                  form.valor_modo === 'auto'
                    ? 'Valor pela tabela do tipo de DTF (ou pelo valor especial do cliente).'
                    : form.valor_modo === 'metro'
                      ? 'Valor de metragem manual: o total sai da metragem × o preço do metro.'
                      : 'Valor total digitado à mão.'
                }
              >
                <div className="space-y-2">
                  {/* escolha de como o valor da fila é calculado */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {MODOS_VALOR.map((modo) => (
                      <button
                        key={modo.id}
                        type="button"
                        title={modo.ajuda}
                        onClick={() => trocarModoValor(modo.id)}
                        className={cn(
                          'min-h-[40px] rounded-xl border px-2 py-2 text-sm font-bold transition active:scale-[0.98] sm:min-h-0 sm:text-xs',
                          form.valor_modo === modo.id
                            ? 'border-transparent bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white shadow-soft'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-purple-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
                        )}
                      >
                        {modo.label}
                      </button>
                    ))}
                  </div>

                  {/* preço do metro combinado só nesta fila */}
                  {form.valor_modo === 'metro' ? (
                    <div>
                      <span className="mb-1 block text-xs font-semibold text-slate-500">
                        Valor do metro (R$)
                      </span>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 select-none text-sm font-bold text-slate-400">
                          R$
                        </span>
                        <Entrada
                          className="pl-11 font-bold"
                          style={{ paddingLeft: '2.65rem' }}
                          value={valorMetroTxt}
                          onChange={(e) => setValorMetroTxt(e.target.value.replace(/[^\d.,]/g, ''))}
                          placeholder="Ex.: 65,00"
                          inputMode="decimal"
                        />
                      </div>
                    </div>
                  ) : null}

                  {/* total da fila */}
                  <div>
                    <span className="mb-1 block text-xs font-semibold text-slate-500">Total do pedido</span>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 select-none text-sm font-bold text-slate-400">
                        R$
                      </span>
                      <Entrada
                        className="pl-11 font-bold"
                        style={{ paddingLeft: '2.65rem' }}
                        value={form.valor_modo === 'manual' ? valorTxt : numeroBR(valorFinal)}
                        onChange={(e) => {
                          setValorTxt(e.target.value.replace(/[^\d.,]/g, ''))
                          set({ valor_modo: 'manual' })
                        }}
                        readOnly={form.valor_modo !== 'manual'}
                        inputMode="decimal"
                      />
                    </div>
                  </div>

                  <p className="text-xs text-slate-500">
                    {form.valor_modo === 'auto'
                      ? `${metrosNum.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m × ${moeda(precoTabela)} = ${moeda(valorAuto)}`
                      : form.valor_modo === 'metro'
                        ? `${metrosNum.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m × ${moeda(valorMetroManual)} = ${moeda(valorFinal)} — comissão pela faixa deste valor do metro.`
                        : 'Valor digitado manualmente pelo vendedor.'}
                  </p>
                </div>
              </Campo>

              <Campo label="Entregue ao cliente?" dica="Opcional — não entra no relatório." className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() => set({ entregue: !form.entregue })}
                  className={cn(
                    'h-10 w-full rounded-xl border text-sm font-bold transition',
                    form.entregue
                      ? 'border-transparent bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow-soft'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
                  )}
                >
                  {form.entregue ? 'Entregue' : 'Ainda não entregue'}
                </button>
              </Campo>

              {mostrarExtras ? (
                <>
                  <Campo label="Forma de pagamento" className="sm:col-span-2">
                    <Selecao value={form.forma_pagamento} onChange={(e) => set({ forma_pagamento: e.target.value })}>
                      <option value="">Não informada</option>
                      {FORMAS_PAGAMENTO.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </Selecao>
                  </Campo>

                  <Campo label="Observações" className="sm:col-span-2">
                    <AreaTexto
                      value={form.observacoes}
                      onChange={(e) => set({ observacoes: e.target.value })}
                      placeholder="Alguma observação importante sobre este pedido..."
                    />
                  </Campo>
                </>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400 sm:col-span-2 dark:border-slate-700">
                  Forma de pagamento, observações, entrega e comprovante ficam em “Mais opções”, no topo
                  deste cartão.
                </p>
              )}
            </div>
          </Cartao>

          {/* ------------------------------ artes ----------------------------- */}
          <Cartao>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-800">
                <Paperclip className="h-4 w-4 text-purple-600" /> Arquivos de arte
              </h3>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={inputArquivos}
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const lista = Array.from(e.target.files ?? [])
                    setArquivosNovos((a) => [...a, ...lista])
                    e.target.value = ''
                  }}
                />
                <Botao
                  type="button"
                  variante="secundario"
                  icone={Plus}
                  className="w-full sm:w-auto"
                  onClick={() => inputArquivos.current?.click()}
                >
                  Adicionar arquivos
                </Botao>
              </div>
            </div>

            {arquivosNovos.length ? (
              <div className="mb-3 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-amber-600">
                  Arquivos novos (serão salvos ao gravar o pedido)
                </p>
                {arquivosNovos.map((f, i) => (
                  <div
                    key={`${f.name}-${i}`}
                    className="flex items-center gap-3 rounded-xl border border-amber-100 bg-amber-50/60 p-2.5"
                  >
                    <ImageIcon className="h-5 w-5 text-amber-600" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-700">{f.name}</p>
                      <p className="text-[11px] text-slate-400">{tamanhoLegivel(f.size)}</p>
                    </div>
                    <Botao
                      type="button"
                      tamanho="sm"
                      variante="ghost"
                      icone={X}
                      onClick={() => setArquivosNovos((a) => a.filter((_, j) => j !== i))}
                    >
                      Remover
                    </Botao>
                  </div>
                ))}
              </div>
            ) : null}

            {existente && arquivosDoPedido.length ? (
              <div className="space-y-2">
                {arquivosDoPedido.map((a) => (
                  <LinhaArquivo
                    key={a.id}
                    arquivo={a}
                    onExcluir={async (arq) => {
                      const ok = await confirmar({
                        titulo: 'Excluir este arquivo?',
                        mensagem: arq.nome,
                        textoBotao: 'Excluir arquivo',
                      })
                      if (ok) await excluirArquivoDoPedido(arq)
                    }}
                  />
                ))}
              </div>
            ) : !arquivosNovos.length ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-400">
                Nenhum arquivo enviado. Aceita imagens e PDF.
              </p>
            ) : null}
          </Cartao>

        </div>

        {/* --------------------------- coluna lateral ------------------------- */}
        <div className="space-y-4">
          <Cartao>
            <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-slate-800">
              <Calculator className="h-4 w-4 text-purple-600" /> Resumo
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Cliente</span>
                <span className="font-semibold text-slate-800">{form.cliente_nome || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Vendedor</span>
                <span className="font-semibold text-slate-800">{nomeVendedor(form.vendedor_id)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Tipo de DTF</span>
                <span className="font-semibold text-slate-800">
                  {tipoDtfEscolhido ? rotuloTipoDtf(tipoDtfEscolhido) : 'Selecione acima'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Metragem</span>
                <span className="font-semibold text-slate-800">{metros(metrosNum)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Valor do metro</span>
                <span className="font-semibold text-slate-800">
                  {valorMetroPraticado > 0 ? moeda(valorMetroPraticado) : '—'}
                </span>
              </div>
              {/* de onde vem o valor do metro mostrado (o valor realmente cobrado) */}
              <p className="-mt-1 text-right text-[11px] text-slate-400">{origemValor}</p>
              <div className="mt-2 flex items-center justify-between border-t border-dashed border-slate-200 pt-2">
                <span className="font-bold text-slate-600 dark:text-slate-300">Total</span>
                <span className="text-xl font-black text-emerald-600">{moeda(valorFinal)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Comissão ({percentualBR(percentualComissao)})</span>
                <span className="font-semibold text-amber-600">
                  {moeda(valorFinal * (percentualComissao / 100))}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Etiqueta className="border-emerald-200 bg-emerald-50 text-emerald-700">Concluída e paga</Etiqueta>
                <EtiquetaEntrega entregue={form.entregue} />
              </div>
            </div>
          </Cartao>

          {mostrarExtras ? (
            <>
          {/* importar comprovante */}
          <Cartao>
            <h3 className="mb-2 flex items-center gap-2 text-base font-extrabold text-slate-800">
              <Sparkles className="h-4 w-4 text-purple-600" /> Importar comprovante
            </h3>
            <p className="mb-3 text-xs text-slate-500">
              Envie a foto do comprovante e a IA preenche cliente, valor e data para você conferir.
            </p>
            <input
              ref={inputComprovante}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void lerComprovante(f)
                e.target.value = ''
              }}
            />
            <Botao
              type="button"
              variante="secundario"
              icone={ScanLine}
              carregando={lendoComprovante}
              onClick={() => inputComprovante.current?.click()}
            >
              Enviar comprovante
            </Botao>
            {!db.configuracoes.openai_key ? (
              <p className="mt-2 text-[11px] text-slate-400">
                Precisa da chave da IA configurada em ⚙️ Configurações.
              </p>
            ) : null}
          </Cartao>

          {/* entrega */}
          <Cartao>
            <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-slate-800">
              <Truck className="h-4 w-4 text-purple-600" /> Entrega
            </h3>
            <div className="mb-3 grid grid-cols-2 gap-2">
              {(['retirada', 'correios'] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => set({ tipo_entrega: t })}
                  className={cn(
                    'rounded-xl border px-3 py-2 text-sm font-bold transition',
                    form.tipo_entrega === t
                      ? 'border-transparent bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white shadow-soft'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-purple-200',
                  )}
                >
                  {LABEL_ENTREGA[t]}
                </button>
              ))}
            </div>

            {form.tipo_entrega === 'correios' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo label="Endereço" className="sm:col-span-2">
                  <Entrada value={form.endereco} onChange={(e) => set({ endereco: e.target.value })} />
                </Campo>
                <Campo label="Cidade">
                  <Entrada value={form.cidade} onChange={(e) => set({ cidade: e.target.value })} />
                </Campo>
                <Campo label="Estado">
                  <Selecao value={form.estado} onChange={(e) => set({ estado: e.target.value })}>
                    <option value="">UF</option>
                    {ESTADOS.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </Selecao>
                </Campo>
                <Campo label="CEP">
                  <Entrada value={form.cep} onChange={(e) => set({ cep: e.target.value })} />
                </Campo>
                <Campo label="Código de rastreio">
                  <Entrada
                    value={form.codigo_rastreio}
                    onChange={(e) => set({ codigo_rastreio: e.target.value })}
                    placeholder="AA123456789BR"
                  />
                </Campo>
                <Campo label="Data de envio">
                  <Entrada
                    type="date"
                    value={paraInputDate(form.data_envio)}
                    onChange={(e) => set({ data_envio: e.target.value || null })}
                  />
                </Campo>
                <Campo label="Data de entrega">
                  <Entrada
                    type="date"
                    value={paraInputDate(form.data_entrega)}
                    onChange={(e) => set({ data_entrega: e.target.value || null })}
                  />
                </Campo>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo label="Retirado por">
                  <Entrada
                    value={form.retirado_por}
                    onChange={(e) => set({ retirado_por: e.target.value })}
                    placeholder="Nome de quem retirou"
                  />
                </Campo>
                <Campo label="Data da retirada">
                  <Entrada
                    type="date"
                    value={paraInputDate(form.data_retirada)}
                    onChange={(e) => set({ data_retirada: e.target.value || null })}
                  />
                </Campo>
              </div>
            )}
          </Cartao>
            </>
          ) : null}
        </div>
      </div>

      {/* no celular fica acima da barra de navegação (74px) e os botões dividem a largura */}
      <div className="sticky bottom-[5.5rem] z-30 mt-4 flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white/95 p-3 shadow-hover backdrop-blur sm:bottom-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/95">
        <div className="text-center text-sm sm:text-left">
          <span className="text-slate-500 dark:text-slate-400">Total do pedido: </span>
          <span className="text-xl font-black text-emerald-600">{moeda(valorFinal)}</span>
        </div>
        <div className="grid auto-cols-fr grid-flow-col gap-2 sm:flex">
          <Botao variante="secundario" type="button" onClick={() => navegar('/pedidos')}>
            {somenteLeitura ? 'Voltar' : 'Cancelar'}
          </Botao>
          {!somenteLeitura ? (
            <Botao icone={Save} type="submit" carregando={salvando}>
              {existente ? 'Salvar alterações' : 'Criar pedido'}
            </Botao>
          ) : null}
        </div>
      </div>

      {dialog}
    </form>
  )
}
