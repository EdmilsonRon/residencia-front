import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { request } from '../services/api';
import { useCategorias } from './CategoriasContext';

const TransacoesContext = createContext(null);

function normalizarTipoParaFront(tipoApi) {
  if (!tipoApi) return 'Despesa';
  const limpo = String(tipoApi)
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (limpo === 'RECEITA' || limpo.includes('RECEIT')) return 'Receita';
  if (limpo === 'DESPESA' || limpo.includes('DESPES')) return 'Despesa';
  return 'Despesa';
}

function normalizarTipoParaApi(tipoFront) {
  if (!tipoFront) return 'DESPESA';
  const upper = String(tipoFront).toUpperCase();
  if (upper === 'RECEITA') return 'RECEITA';
  if (upper === 'DESPESA') return 'DESPESA';
  return upper;
}

function obterEstiloPorCategoria(nomeCategoria, tipoFront) {
  const nome = (nomeCategoria || '').toLowerCase();

  if (nome.includes('salário') || nome.includes('salario')) {
    return { icone: 'wallet-outline', corFundo: '#E4F5E9', corIcone: '#238B45' };
  }
  if (nome.includes('alimenta') || nome.includes('mercado')) {
    return { icone: 'cart-outline', corFundo: '#FCE8E6', corIcone: '#D92344' };
  }
  if (nome.includes('saúde') || nome.includes('saude') || nome.includes('academia')) {
    return { icone: 'fitness-outline', corFundo: '#F0E9FF', corIcone: '#7950C7' };
  }
  if (nome.includes('trabalho') || nome.includes('freelance')) {
    return { icone: 'laptop-outline', corFundo: '#E7F0FF', corIcone: '#3574C8' };
  }
  if (nome.includes('moradia') || nome.includes('internet')) {
    return { icone: 'wifi-outline', corFundo: '#FFF0DD', corIcone: '#C47A16' };
  }
  if (nome.includes('energia') || nome.includes('luz') || nome.includes('contas')) {
    return { icone: 'flash-outline', corFundo: '#FFF4CC', corIcone: '#B58A00' };
  }
  if (nome.includes('venda')) {
    return { icone: 'cash-outline', corFundo: '#E4F5E9', corIcone: '#238B45' };
  }
  if (nome.includes('transporte')) {
    return { icone: 'car-outline', corFundo: '#E7F0FF', corIcone: '#3574C8' };
  }
  if (nome.includes('lazer')) {
    return { icone: 'game-controller-outline', corFundo: '#F0E9FF', corIcone: '#7950C7' };
  }

  if (tipoFront === 'Receita') {
    return { icone: 'trending-up-outline', corFundo: '#E4F5E9', corIcone: '#238B45' };
  }

  return { icone: 'receipt-outline', corFundo: '#FCE8E6', corIcone: '#D92344' };
}

function formatarTransacaoDaApi(item) {
  const tipoBruto = item.tipo ?? item.tipoTransacao;
  const tipoFront = normalizarTipoParaFront(tipoBruto);
  const categoriaNome =
    typeof item.categoria === 'string'
      ? item.categoria
      : item.categoria?.nome || item.nomeCategoria || 'Outros';
  const estilo = obterEstiloPorCategoria(categoriaNome, tipoFront);

  const valorLimpo =
    typeof item.valor === 'string'
      ? Number(item.valor.replace(',', '.'))
      : Number(item.valor);

  return {
    id: String(item.idTransacao ?? item.id),
    descricao: item.descricao ?? '',
    categoria: categoriaNome,
    data: item.data,
    valor: Number.isFinite(valorLimpo) ? Math.abs(valorLimpo) : 0,
    tipo: tipoFront,
    icone: estilo.icone,
    corFundo: estilo.corFundo,
    corIcone: estilo.corIcone,
  };
}

export function TransacoesProvider({ children }) {
  const { categorias } = useCategorias();
  const [transacoes, setTransacoes] = useState([]);
  const [carregando, setCarregando] = useState(false);

  const carregarTransacoes = useCallback(async (dataInicio, dataFim) => {
    setCarregando(true);
    try {
      const params = new URLSearchParams();
      if (dataInicio) params.append('dataInicio', dataInicio);
      if (dataFim) params.append('dataFim', dataFim);

      const query = params.toString();
      const endpoint = query ? `/transacoes?${query}` : '/transacoes';

      const dados = await request(endpoint);
      const lista = Array.isArray(dados) ? dados : [];
      setTransacoes(lista.map(formatarTransacaoDaApi));
    } catch (error) {
      console.error('Erro ao carregar transações:', error);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarTransacoes();
  }, [carregarTransacoes]);

  async function adicionarTransacao(novaTransacao) {
    const categoriaEncontrada = categorias.find(
      (cat) =>
        cat.nome?.toLowerCase() === (novaTransacao.categoria || '').trim().toLowerCase()
    );

    const payload = {
      descricao: novaTransacao.descricao?.trim(),
      valor: Number(novaTransacao.valor),
      data: novaTransacao.data,
      tipo: normalizarTipoParaApi(novaTransacao.tipo),
      categoriaId: categoriaEncontrada ? Number(categoriaEncontrada.id) : null,
    };

    const criada = await request('/transacoes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    const formatada = formatarTransacaoDaApi({
      ...criada,
      categoria: criada?.categoria || novaTransacao.categoria || 'Outros',
      data: criada?.data || novaTransacao.data,
      tipo: criada?.tipo || payload.tipo,
      valor: criada?.valor ?? payload.valor,
      descricao: criada?.descricao || payload.descricao,
    });

    setTransacoes((atuais) => [formatada, ...atuais]);
    return formatada;
  }

  async function atualizarTransacao(id, dadosAtualizados) {
    const categoriaEncontrada = categorias.find(
      (cat) =>
        cat.nome?.toLowerCase() ===
        (dadosAtualizados.categoria || '').trim().toLowerCase()
    );

    const payload = {
      descricao: dadosAtualizados.descricao?.trim(),
      valor: Number(dadosAtualizados.valor),
      data: dadosAtualizados.data,
      tipo: normalizarTipoParaApi(dadosAtualizados.tipo),
      categoriaId: categoriaEncontrada ? Number(categoriaEncontrada.id) : null,
    };

    const resposta = await request(`/transacoes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });

    const formatada = formatarTransacaoDaApi({
      ...(resposta && typeof resposta === 'object' ? resposta : {}),
      id: resposta?.idTransacao ?? resposta?.id ?? id,
      descricao: resposta?.descricao ?? payload.descricao,
      valor: resposta?.valor ?? payload.valor,
      data: resposta?.data ?? payload.data,
      tipo: resposta?.tipo ?? payload.tipo,
      categoria:
        resposta?.categoria ?? dadosAtualizados.categoria ?? 'Outros',
    });

    setTransacoes((atuais) =>
      atuais.map((item) => (String(item.id) === String(id) ? formatada : item))
    );

    return formatada;
  }

  async function excluirTransacao(id) {
    await request(`/transacoes/${id}`, {
      method: 'DELETE',
    });
    setTransacoes((atuais) => atuais.filter((t) => String(t.id) !== String(id)));
  }

  function atualizarCategoriaTransacoes(
    categoriaAntiga,
    categoriaNova,
    tipo
  ) {
    setTransacoes((transacoesAtuais) =>
      transacoesAtuais.map((transacao) => {
        if (
          transacao.categoria === categoriaAntiga &&
          transacao.tipo === tipo
        ) {
          return {
            ...transacao,
            categoria: categoriaNova,
          };
        }

        return transacao;
      })
    );
  }

  return (
    <TransacoesContext.Provider
      value={{
        transacoes,
        carregando,
        carregarTransacoes,
        adicionarTransacao,
        atualizarTransacao,
        excluirTransacao,
        atualizarCategoriaTransacoes,
      }}
    >
      {children}
    </TransacoesContext.Provider>
  );
}

export function useTransacoes() {
  const contexto = useContext(TransacoesContext);

  if (!contexto) {
    throw new Error(
      'useTransacoes precisa ser utilizado dentro de TransacoesProvider.'
    );
  }

  return contexto;
}