import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { request } from '../services/api';
import { useCategorias } from './CategoriasContext';

const OrcamentosContext = createContext(null);

function obterMesAnoAtual() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}`;
}

function formatarOrcamentoDaApi(item, mesAnoFallback) {
  const nomeCategoria = item.nomeCategoria || item.categoria?.nome || 'Outros';
  const valorLimite = Number(item.valorLimite ?? item.limite ?? 0) || 0;
  const valorGasto = Number(item.valorGasto ?? 0) || 0;
  const valorRestante =
    item.valorRestante !== undefined && item.valorRestante !== null
      ? Number(item.valorRestante) || 0
      : valorLimite - valorGasto;

  return {
    id: String(item.id),
    mesAno: item.mesAno || mesAnoFallback,
    categoria: nomeCategoria,
    nomeCategoria,
    categoriaId: item.categoriaId ?? item.categoria?.id ?? null,
    valorLimite,
    valorGasto,
    valorRestante,
    percentualUtilizado: Number(item.percentualUtilizado ?? 0) || 0,
    statusConsumo: item.statusConsumo || 'NORMAL',
  };
}

export function OrcamentosProvider({ children }) {
  const { categorias } = useCategorias();
  const [mesAnoAtual, setMesAnoAtual] = useState(obterMesAnoAtual);
  const [orcamentos, setOrcamentos] = useState([]);
  const [carregando, setCarregando] = useState(false);

  const carregarOrcamentos = useCallback(
    async (mesAno = mesAnoAtual) => {
      const alvo = mesAno || obterMesAnoAtual();
      setCarregando(true);
      try {
        const dados = await request(`/orcamentos/${encodeURIComponent(alvo)}`);
        const lista = Array.isArray(dados) ? dados : [];
        setOrcamentos(lista.map((item) => formatarOrcamentoDaApi(item, alvo)));
      } catch (error) {
        console.error('Erro ao carregar orçamentos:', error);
      } finally {
        setCarregando(false);
      }
    },
    [mesAnoAtual]
  );

  useEffect(() => {
    carregarOrcamentos(mesAnoAtual);
  }, [carregarOrcamentos, mesAnoAtual]);

  function resolverCategoriaId(dados) {
    const nomeCat = (dados.categoria || dados.nomeCategoria || '')
      .trim()
      .toLowerCase();

    const categoriaEncontrada = categorias.find(
      (cat) =>
        String(cat.id) === String(dados.categoriaId) ||
        cat.nome?.trim().toLowerCase() === nomeCat
    );

    if (categoriaEncontrada) return Number(categoriaEncontrada.id);
    if (dados.categoriaId) return Number(dados.categoriaId);
    return null;
  }

  async function adicionarOrcamento(novoOrcamento) {
    const mesAno = novoOrcamento.mesAno || mesAnoAtual;
    const categoriaId = resolverCategoriaId(novoOrcamento);
    const valorLimite =
      Number(novoOrcamento.valorLimite ?? novoOrcamento.limite ?? 0) || 0;

    const payload = {
      mesAno,
      valorLimite,
      categoria: categoriaId ? { id: categoriaId } : null,
    };

    await request('/orcamentos', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    await carregarOrcamentos(mesAno);
  }

  async function editarOrcamento(id, dadosAtualizados) {
    const atual = orcamentos.find((item) => String(item.id) === String(id));
    const mesAno = dadosAtualizados.mesAno || atual?.mesAno || mesAnoAtual;
    const categoriaId =
      resolverCategoriaId(dadosAtualizados) ??
      (atual?.categoriaId ? Number(atual.categoriaId) : null);
    const valorLimite =
      Number(
        dadosAtualizados.valorLimite ??
          dadosAtualizados.limite ??
          atual?.valorLimite ??
          0
      ) || 0;

    const payload = {
      mesAno,
      valorLimite,
      categoria: categoriaId ? { id: categoriaId } : null,
    };

    await request(`/orcamentos/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });

    await carregarOrcamentos(mesAno);
  }

  async function excluirOrcamento(id) {
    await request(`/orcamentos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });

    setOrcamentos((anteriores) =>
      anteriores.filter((item) => String(item.id) !== String(id))
    );
  }

  return (
    <OrcamentosContext.Provider
      value={{
        orcamentos,
        mesAnoAtual,
        setMesAnoAtual,
        carregando,
        carregarOrcamentos,
        adicionarOrcamento,
        editarOrcamento,
        excluirOrcamento,
      }}
    >
      {children}
    </OrcamentosContext.Provider>
  );
}

export function useOrcamentos() {
  const contexto = useContext(OrcamentosContext);

  if (!contexto) {
    throw new Error(
      'useOrcamentos precisa ser utilizado dentro de OrcamentosProvider.'
    );
  }

  return contexto;
}