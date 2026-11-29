import React, { useEffect, useMemo, useState } from 'react';

import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  Platform,
  StyleSheet,
} from 'react-native';

import { useTransacoes } from '../../contexts/TransacoesContext';
import { useCategorias } from '../../contexts/CategoriasContext';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';


function brParaIso(dataBr) {
  const limpo = (dataBr || '').trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(limpo);
  if (!match) return '';
  const [, dia, mes, ano] = match;
  const d = Number(dia);
  const m = Number(mes);
  const a = Number(ano);
  if (m < 1 || m > 12 || d < 1 || d > 31) return '';
  const dataObj = new Date(a, m - 1, d);
  if (
    dataObj.getFullYear() !== a ||
    dataObj.getMonth() !== m - 1 ||
    dataObj.getDate() !== d
  ) {
    return '';
  }
  return `${ano}-${mes}-${dia}`;
}

function isoParaBr(dataIso) {
  if (!dataIso || !dataIso.includes('-')) return dataIso || '';
  const partes = dataIso.split('-');
  if (partes.length !== 3) return dataIso;
  const [ano, mes, dia] = partes;
  return `${dia}/${mes}/${ano}`;
}

function mascararDataBr(texto) {
  const digitos = (texto || '').replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) {
    return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  }
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

export default function Transacoes() {
  const [filtroAtivo, setFiltroAtivo] = useState('Todas');
  const [busca, setBusca] = useState('');

  // Painel de filtro de datas (abre/fecha ao clicar no botão "Filtro")
  const [painelFiltroAberto, setPainelFiltroAberto] = useState(false);
  const [dataInicioBr, setDataInicioBr] = useState('');
  const [dataFimBr, setDataFimBr] = useState('');

  // Estados do modal de edição
  const [transacaoEditando, setTransacaoEditando] = useState(null);
  const [descricaoEdit, setDescricaoEdit] = useState('');
  const [valorEdit, setValorEdit] = useState('');
  const [dataEdit, setDataEdit] = useState('');
  const [tipoEdit, setTipoEdit] = useState('Despesa');
  const [categoriaEdit, setCategoriaEdit] = useState('');
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [excluindoId, setExcluindoId] = useState(null);

  const {
    transacoes,
    carregarTransacoes,
    atualizarTransacao,
    excluirTransacao,
  } = useTransacoes();
  const { categorias } = useCategorias();

  const dataInicioIso = useMemo(() => brParaIso(dataInicioBr), [dataInicioBr]);
  const dataFimIso = useMemo(() => brParaIso(dataFimBr), [dataFimBr]);

  useEffect(() => {
    if (!dataInicioIso && !dataFimIso) {
      carregarTransacoes();
    } else {
      carregarTransacoes(dataInicioIso || undefined, dataFimIso || undefined);
    }
  }, [dataInicioIso, dataFimIso, carregarTransacoes]);

  function mostrarAviso(titulo, mensagem) {
    if (Platform.OS === 'web') {
      window.alert(`${titulo}\n\n${mensagem}`);
    } else {
      Alert.alert(titulo, mensagem);
    }
  }

  function formatarMoeda(valor) {
    return (Number(valor) || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });
  }

  const totalReceitas = transacoes
    .filter((item) => item.tipo === 'Receita')
    .reduce((total, item) => total + (Number(item.valor) || 0), 0);

  const totalDespesas = transacoes
    .filter((item) => item.tipo === 'Despesa')
    .reduce((total, item) => total + (Number(item.valor) || 0), 0);

  const saldoPeriodo = totalReceitas - totalDespesas;

  const transacoesFiltradas = useMemo(() => {
    return transacoes.filter((item) => {
      const correspondeAoFiltro =
        filtroAtivo === 'Todas' || item.tipo === filtroAtivo;

      const textoBusca = busca.trim().toLowerCase();
      const correspondeABusca =
        !textoBusca ||
        item.descricao.toLowerCase().includes(textoBusca) ||
        item.categoria.toLowerCase().includes(textoBusca);

      const dataItem = item.data || '';
      const depoisDeInicio = !dataInicioIso || dataItem >= dataInicioIso;
      const antesDeFim = !dataFimIso || dataItem <= dataFimIso;

      return (
        correspondeAoFiltro &&
        correspondeABusca &&
        depoisDeInicio &&
        antesDeFim
      );
    });
  }, [transacoes, filtroAtivo, busca, dataInicioIso, dataFimIso]);

  const gruposPorData = useMemo(() => {
    const grupos = {};

    transacoesFiltradas.forEach((item) => {
      if (!grupos[item.data]) {
        grupos[item.data] = [];
      }

      grupos[item.data].push(item);
    });

    Object.keys(grupos).forEach((data) => {
      grupos[data].sort((a, b) => {
        return (b.criadoEm || '').localeCompare(a.criadoEm || '');
      });
    });

    return Object.entries(grupos).sort(([dataA], [dataB]) => {
      return dataB.localeCompare(dataA);
    });
  }, [transacoesFiltradas]);

  function abrirNovaTransacao() {
    router.push('/nova-transacao');
  }

  function abrirEdicao(item) {
    setTransacaoEditando(item);
    setDescricaoEdit(item.descricao || '');
    setValorEdit(String(item.valor ?? ''));
    setDataEdit(isoParaBr(item.data || ''));
    setTipoEdit(item.tipo || 'Despesa');
    setCategoriaEdit(item.categoria || '');
  }

  function fecharEdicao() {
    if (salvandoEdicao) return;
    setTransacaoEditando(null);
  }

  async function salvarEdicao() {
    if (!transacaoEditando) return;

    const valorNumerico = Number(String(valorEdit).replace(',', '.'));
    if (!descricaoEdit.trim()) {
      mostrarAviso('Atenção', 'Informe a descrição da transação.');
      return;
    }
    if (!valorNumerico || valorNumerico <= 0) {
      mostrarAviso('Atenção', 'Informe um valor maior que zero.');
      return;
    }

    const dataFinalIso = dataEdit.includes('/')
      ? brParaIso(dataEdit) || dataEdit.trim()
      : dataEdit.trim();

    setSalvandoEdicao(true);
    try {
      await atualizarTransacao(transacaoEditando.id, {
        descricao: descricaoEdit.trim(),
        valor: valorNumerico,
        data: dataFinalIso,
        tipo: tipoEdit,
        categoria: categoriaEdit.trim(),
      });
      setTransacaoEditando(null);
    } catch (error) {
      mostrarAviso(
        'Erro ao atualizar',
        error.message || 'Não foi possível salvar as alterações.'
      );
    } finally {
      setSalvandoEdicao(false);
    }
  }

  async function executarExclusao(item) {
    setExcluindoId(item.id);
    try {
      await excluirTransacao(item.id);
    } catch (error) {
      mostrarAviso(
        'Erro ao excluir',
        error.message || 'Não foi possível excluir a transação.'
      );
    } finally {
      setExcluindoId(null);
    }
  }

  function confirmarExclusao(item) {
    const mensagem = `Deseja excluir "${item.descricao}" (${formatarMoeda(item.valor)})?`;

    if (Platform.OS === 'web') {
      if (window.confirm(mensagem)) {
        executarExclusao(item);
      }
      return;
    }

    Alert.alert('Excluir transação', mensagem, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => executarExclusao(item),
      },
    ]);
  }

  function renderizarTransacao(item) {
    const receita = item.tipo === 'Receita';
    const excluindo = String(excluindoId) === String(item.id);

    return (
      <View key={item.id} style={estilos.transacao}>
        <View
          style={[
            estilos.iconeTransacao,
            { backgroundColor: item.corFundo },
          ]}
        >
          <Ionicons
            name={item.icone}
            size={22}
            color={item.corIcone}
          />
        </View>

        <View style={estilos.detalhesTransacao}>
          <Text style={estilos.descricaoTransacao} numberOfLines={1}>
            {item.descricao}
          </Text>

          <Text style={estilos.categoriaTransacao} numberOfLines={1}>
            {item.categoria}
          </Text>
        </View>

        <View style={estilos.areaValor}>
          <Text
            style={[
              estilos.valorTransacao,
              receita
                ? estilos.valorReceita
                : estilos.valorDespesa,
            ]}
          >
            {receita ? '+' : '-'}
            {formatarMoeda(item.valor)}
          </Text>

          <Text style={estilos.tipoTransacao}>
            {item.tipo}
          </Text>
        </View>

        <View style={estilos.acoesTransacao}>
          <TouchableOpacity
            style={estilos.botaoAcao}
            onPress={() => abrirEdicao(item)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`Editar ${item.descricao}`}
          >
            <Ionicons
              name="create-outline"
              size={18}
              color="#555555"
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[estilos.botaoAcao, estilos.botaoExcluir]}
            onPress={() => confirmarExclusao(item)}
            disabled={excluindo}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`Excluir ${item.descricao}`}
          >
            <Ionicons
              name="trash-outline"
              size={18}
              color="#D92344"
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  function formatarData(data) {
    if (!data || !data.includes('-')) return data || '';
    const [ano, mes, dia] = data.split('-');

    const meses = [
      'jan.',
      'fev.',
      'mar.',
      'abr.',
      'mai.',
      'jun.',
      'jul.',
      'ago.',
      'set.',
      'out.',
      'nov.',
      'dez.',
    ];

    return `${dia} ${meses[Number(mes) - 1] || ''} ${ano}`;
  }

  const temFiltroDataAtivo = Boolean(dataInicioIso || dataFimIso);

  return (
    <View style={estilos.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        <View style={estilos.cabecalho}>
          <View>
            <Text style={estilos.subtitulo}>
              Acompanhe suas movimentações
            </Text>

            <Text style={estilos.titulo}>
              Transações
            </Text>
          </View>

          <TouchableOpacity
            style={estilos.botaoAdicionar}
            activeOpacity={0.8}
            onPress={abrirNovaTransacao}
            accessibilityRole="button"
            accessibilityLabel="Adicionar transação"
          >
            <Ionicons
              name="add"
              size={27}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>

        <View style={estilos.cartaoSaldo}>
          <Text style={estilos.rotuloSaldo}>
            Saldo das movimentações
          </Text>

          <Text style={estilos.valorSaldo}>
            {formatarMoeda(saldoPeriodo)}
          </Text>

          <View style={estilos.linhaResumo}>
            <View style={estilos.itemResumo}>
              <View style={estilos.iconeResumoReceita}>
                <Ionicons
                  name="arrow-down"
                  size={17}
                  color="#FFFFFF"
                />
              </View>

              <View>
                <Text style={estilos.rotuloResumo}>
                  Receitas
                </Text>

                <Text style={estilos.valorResumo}>
                  {formatarMoeda(totalReceitas)}
                </Text>
              </View>
            </View>

            <View style={estilos.itemResumo}>
              <View style={estilos.iconeResumoDespesa}>
                <Ionicons
                  name="arrow-up"
                  size={17}
                  color="#FFFFFF"
                />
              </View>

              <View>
                <Text style={estilos.rotuloResumo}>
                  Despesas
                </Text>

                <Text style={estilos.valorResumo}>
                  {formatarMoeda(totalDespesas)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={estilos.cabecalhoLista}>
          <Text style={estilos.tituloSecao}>
            Movimentações
          </Text>

          <TouchableOpacity
            style={[
              estilos.seletorPeriodo,
              (painelFiltroAberto || temFiltroDataAtivo) &&
                estilos.seletorPeriodoAtivo,
            ]}
            onPress={() => setPainelFiltroAberto((aberto) => !aberto)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Abrir filtro por data"
          >
            <Ionicons
              name="calendar-outline"
              size={16}
              color="#D92344"
            />

            <Text style={estilos.textoPeriodo}>
              Filtro
            </Text>
          </TouchableOpacity>
        </View>

        {painelFiltroAberto && (
          <View style={estilos.caixaFiltroData}>
            <View style={estilos.linhaDatas}>
              <TextInput
                style={estilos.inputData}
                placeholder="De (DD/MM/AAAA)"
                placeholderTextColor="#999999"
                value={dataInicioBr}
                onChangeText={(texto) => setDataInicioBr(mascararDataBr(texto))}
                keyboardType="numeric"
                maxLength={10}
              />
              <TextInput
                style={estilos.inputData}
                placeholder="Até (DD/MM/AAAA)"
                placeholderTextColor="#999999"
                value={dataFimBr}
                onChangeText={(texto) => setDataFimBr(mascararDataBr(texto))}
                keyboardType="numeric"
                maxLength={10}
              />
            </View>

            {temFiltroDataAtivo && (
              <TouchableOpacity
                style={estilos.limparDatasBtn}
                onPress={() => {
                  setDataInicioBr('');
                  setDataFimBr('');
                }}
              >
                <Text style={estilos.limparDatasTexto}>Limpar datas</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <View style={estilos.campoBusca}>
          <Ionicons
            name="search-outline"
            size={21}
            color="#888888"
          />

          <TextInput
            style={estilos.inputBusca}
            placeholder="Buscar transação ou categoria"
            placeholderTextColor="#999999"
            value={busca}
            onChangeText={setBusca}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Buscar transação ou categoria"
          />

          {busca.length > 0 && (
            <TouchableOpacity
              onPress={() => setBusca('')}
              accessibilityLabel="Limpar pesquisa"
            >
              <Ionicons
                name="close-circle"
                size={20}
                color="#888888"
              />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={estilos.filtros}
        >
          {['Todas', 'Receita', 'Despesa'].map((filtro) => {
            const ativo = filtroAtivo === filtro;

            return (
              <TouchableOpacity
                key={filtro}
                style={[
                  estilos.botaoFiltro,
                  ativo && estilos.botaoFiltroAtivo,
                ]}
                onPress={() => setFiltroAtivo(filtro)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    estilos.textoFiltro,
                    ativo && estilos.textoFiltroAtivo,
                  ]}
                >
                  {filtro === 'Todas'
                    ? 'Todas'
                    : filtro === 'Receita'
                      ? 'Receitas'
                      : 'Despesas'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {gruposPorData.length > 0 ? (
          gruposPorData.map(([data, itens]) => (
            <View key={data} style={estilos.grupoData}>
              <Text style={estilos.tituloData}>
                {formatarData(data)}
              </Text>

              <View style={estilos.cartaoTransacoes}>
                {itens.map(renderizarTransacao)}
              </View>
            </View>
          ))
        ) : (
          <View style={estilos.estadoVazio}>
            <View style={estilos.iconeVazio}>
              <Ionicons
                name="search-outline"
                size={32}
                color="#D92344"
              />
            </View>

            <Text style={estilos.tituloVazio}>
              Nenhuma transação encontrada
            </Text>

            <Text style={estilos.textoVazio}>
              Tente mudar os filtros ou pesquisar outro nome.
            </Text>

            <TouchableOpacity
              style={estilos.botaoLimpar}
              onPress={() => {
                setBusca('');
                setFiltroAtivo('Todas');
                setDataInicioBr('');
                setDataFimBr('');
              }}
            >
              <Text style={estilos.textoBotaoLimpar}>
                Limpar filtros
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={estilos.rodape}>
          Exibindo {transacoesFiltradas.length}{' '}
          {transacoesFiltradas.length === 1
            ? 'transação'
            : 'transações'}
        </Text>
      </ScrollView>

      <Modal
        visible={Boolean(transacaoEditando)}
        transparent
        animationType="fade"
        onRequestClose={fecharEdicao}
      >
        <View style={estilos.fundoModal}>
          <View style={estilos.caixaModal}>
            <View style={estilos.cabecalhoModal}>
              <Text style={estilos.tituloModal}>
                Editar transação
              </Text>
              <TouchableOpacity onPress={fecharEdicao}>
                <Ionicons name="close" size={22} color="#555555" />
              </TouchableOpacity>
            </View>

            <Text style={estilos.rotuloCampo}>Tipo</Text>
            <View style={estilos.linhaTipoModal}>
              {['Despesa', 'Receita'].map((tipoOpcao) => {
                const selecionado = tipoEdit === tipoOpcao;
                return (
                  <TouchableOpacity
                    key={tipoOpcao}
                    style={[
                      estilos.botaoTipoModal,
                      selecionado && estilos.botaoTipoModalAtivo,
                    ]}
                    onPress={() => setTipoEdit(tipoOpcao)}
                  >
                    <Text
                      style={[
                        estilos.textoTipoModal,
                        selecionado && estilos.textoTipoModalAtivo,
                      ]}
                    >
                      {tipoOpcao}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={estilos.rotuloCampo}>Descrição</Text>
            <TextInput
              style={estilos.inputModal}
              value={descricaoEdit}
              onChangeText={setDescricaoEdit}
              placeholder="Descrição"
              placeholderTextColor="#999999"
            />

            <Text style={estilos.rotuloCampo}>Valor (R$)</Text>
            <TextInput
              style={estilos.inputModal}
              value={valorEdit}
              onChangeText={setValorEdit}
              keyboardType="numeric"
              placeholder="0.00"
              placeholderTextColor="#999999"
            />

            <Text style={estilos.rotuloCampo}>Data (DD/MM/AAAA)</Text>
            <TextInput
              style={estilos.inputModal}
              value={dataEdit}
              onChangeText={(texto) => setDataEdit(mascararDataBr(texto))}
              keyboardType="numeric"
              placeholder="29/11/2026"
              placeholderTextColor="#999999"
              maxLength={10}
            />

            <Text style={estilos.rotuloCampo}>Categoria</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={estilos.listaCategoriasModal}
            >
              {categorias.map((cat) => {
                const ativa =
                  cat.nome?.toLowerCase() === categoriaEdit.trim().toLowerCase();
                return (
                  <TouchableOpacity
                    key={cat.id ?? cat.nome}
                    style={[
                      estilos.chipCategoria,
                      ativa && estilos.chipCategoriaAtiva,
                    ]}
                    onPress={() => setCategoriaEdit(cat.nome)}
                  >
                    <Text
                      style={[
                        estilos.textoChipCategoria,
                        ativa && estilos.textoChipCategoriaAtivo,
                      ]}
                    >
                      {cat.nome}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={estilos.rodapeModal}>
              <TouchableOpacity
                style={estilos.botaoCancelarModal}
                onPress={fecharEdicao}
                disabled={salvandoEdicao}
              >
                <Text style={estilos.textoCancelarModal}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={estilos.botaoSalvarModal}
                onPress={salvarEdicao}
                disabled={salvandoEdicao}
              >
                <Text style={estilos.textoSalvarModal}>
                  {salvandoEdicao ? 'Salvando...' : 'Salvar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  conteudo: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
  },

  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 23,
  },

  subtitulo: {
    color: '#888888',
    fontSize: 12,
    marginBottom: 5,
  },

  titulo: {
    color: '#252525',
    fontSize: 25,
    fontWeight: '800',
  },

  botaoAdicionar: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: '#D92344',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cartaoSaldo: {
    backgroundColor: '#D92344',
    borderRadius: 22,
    padding: 21,
    marginBottom: 28,
  },

  rotuloSaldo: {
    color: '#FFFFFF',
    fontSize: 13,
    opacity: 0.9,
  },

  valorSaldo: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    marginTop: 8,
    marginBottom: 23,
  },

  linhaResumo: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.3)',
    paddingTop: 18,
    gap: 12,
  },

  itemResumo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minWidth: 0,
  },

  iconeResumoReceita: {
    width: 33,
    height: 33,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconeResumoDespesa: {
    width: 33,
    height: 33,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  rotuloResumo: {
    color: '#FFFFFF',
    fontSize: 11,
    opacity: 0.85,
    marginBottom: 4,
  },

  valorResumo: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  cabecalhoLista: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15,
  },

  tituloSecao: {
    fontSize: 18,
    fontWeight: '800',
    color: '#252525',
  },

  seletorPeriodo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#FCE8E6',
  },

  seletorPeriodoAtivo: {
    borderWidth: 1,
    borderColor: '#D92344',
  },

  textoPeriodo: {
    color: '#D92344',
    fontSize: 12,
    fontWeight: '700',
  },

  caixaFiltroData: {
    backgroundColor: '#F8F8F8',
    borderWidth: 1,
    borderColor: '#EEEEEE',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },

  linhaDatas: {
    flexDirection: 'row',
    gap: 10,
  },

  inputData: {
    flex: 1,
    height: 42,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 10,
    fontSize: 12,
    color: '#252525',
  },

  limparDatasBtn: {
    alignSelf: 'flex-end',
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },

  limparDatasTexto: {
    color: '#D92344',
    fontSize: 11,
    fontWeight: '700',
  },

  campoBusca: {
    height: 49,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    backgroundColor: '#F8F8F8',
    borderWidth: 1,
    borderColor: '#EEEEEE',
    borderRadius: 14,
    marginBottom: 17,
  },

  inputBusca: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    color: '#252525',
    paddingVertical: 10,
  },

  filtros: {
    flexDirection: 'row',
    gap: 9,
    paddingBottom: 23,
  },

  botaoFiltro: {
    paddingVertical: 10,
    paddingHorizontal: 19,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    backgroundColor: '#FFFFFF',
  },

  botaoFiltroAtivo: {
    backgroundColor: '#D92344',
    borderColor: '#D92344',
  },

  textoFiltro: {
    color: '#777777',
    fontSize: 12,
    fontWeight: '700',
  },

  textoFiltroAtivo: {
    color: '#FFFFFF',
  },

  grupoData: {
    marginBottom: 22,
  },

  tituloData: {
    color: '#777777',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
  },

  cartaoTransacoes: {
    borderWidth: 1,
    borderColor: '#EEEEEE',
    borderRadius: 19,
    paddingHorizontal: 13,
    backgroundColor: '#FFFFFF',
  },

  transacao: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F1F1',
  },

  iconeTransacao: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  detalhesTransacao: {
    flex: 1,
    minWidth: 0,
  },

  descricaoTransacao: {
    color: '#303030',
    fontSize: 13,
    fontWeight: '700',
  },

  categoriaTransacao: {
    color: '#888888',
    fontSize: 11,
    marginTop: 5,
  },

  areaValor: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },

  valorTransacao: {
    fontSize: 12,
    fontWeight: '800',
  },

  valorReceita: {
    color: '#238B45',
  },

  valorDespesa: {
    color: '#D92344',
  },

  tipoTransacao: {
    color: '#999999',
    fontSize: 10,
    marginTop: 5,
  },

  acoesTransacao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },

  botaoAcao: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F6F6F6',
    alignItems: 'center',
    justifyContent: 'center',
  },

  botaoExcluir: {
    backgroundColor: '#FCE8E6',
  },

  estadoVazio: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 45,
  },

  iconeVazio: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: '#FCE8E6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 17,
  },

  tituloVazio: {
    color: '#303030',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },

  textoVazio: {
    color: '#888888',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
  },

  botaoLimpar: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    backgroundColor: '#FCE8E6',
    borderRadius: 11,
    marginTop: 17,
  },

  textoBotaoLimpar: {
    color: '#D92344',
    fontSize: 12,
    fontWeight: '800',
  },

  rodape: {
    color: '#AAAAAA',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 3,
    marginBottom: 10,
  },

  fundoModal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },

  caixaModal: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },

  cabecalhoModal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  tituloModal: {
    fontSize: 17,
    fontWeight: '800',
    color: '#252525',
  },

  rotuloCampo: {
    fontSize: 12,
    fontWeight: '700',
    color: '#444444',
    marginTop: 10,
    marginBottom: 6,
  },

  linhaTipoModal: {
    flexDirection: 'row',
    gap: 10,
  },

  botaoTipoModal: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    alignItems: 'center',
  },

  botaoTipoModalAtivo: {
    backgroundColor: '#D92344',
    borderColor: '#D92344',
  },

  textoTipoModal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666666',
  },

  textoTipoModalAtivo: {
    color: '#FFFFFF',
  },

  inputModal: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#252525',
    backgroundColor: '#FAFAFA',
  },

  listaCategoriasModal: {
    gap: 8,
    paddingVertical: 4,
  },

  chipCategoria: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F3F3F3',
  },

  chipCategoriaAtiva: {
    backgroundColor: '#D92344',
  },

  textoChipCategoria: {
    fontSize: 12,
    fontWeight: '600',
    color: '#555555',
  },

  textoChipCategoriaAtivo: {
    color: '#FFFFFF',
  },

  rodapeModal: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },

  botaoCancelarModal: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F3F3F3',
  },

  textoCancelarModal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#555555',
  },

  botaoSalvarModal: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#D92344',
  },

  textoSalvarModal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});