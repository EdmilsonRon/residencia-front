import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  Platform,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { financeiroApi } from '../../services/api';

function formatarMoeda(valor) {
  const numero = Number(valor) || 0;
  return numero.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function mostrarAlerta(titulo, mensagem) {
  if (Platform.OS === 'web') {
    window.alert(`${titulo}\n\n${mensagem}`);
  } else {
    Alert.alert(titulo, mensagem);
  }
}

export default function Metas() {
  const [metas, setMetas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // Modal de nova meta
  const [modalNovaVisible, setModalNovaVisible] = useState(false);
  const [nomeMeta, setNomeMeta] = useState('');
  const [valorObjetivo, setValorObjetivo] = useState('');
  const [valorAcumuladoInicial, setValorAcumuladoInicial] = useState('');
  const [dataAlvo, setDataAlvo] = useState('');
  const [salvandoMeta, setSalvandoMeta] = useState(false);

  // Modal de editar meta
  const [metaEditando, setMetaEditando] = useState(null);
  const [nomeMetaEdit, setNomeMetaEdit] = useState('');
  const [valorObjetivoEdit, setValorObjetivoEdit] = useState('');
  const [valorAcumuladoEdit, setValorAcumuladoEdit] = useState('');
  const [dataAlvoEdit, setDataAlvoEdit] = useState('');
  const [atualizandoMeta, setAtualizandoMeta] = useState(false);

  // Modal de depósito
  const [metaDeposito, setMetaDeposito] = useState(null);
  const [valorDeposito, setValorDeposito] = useState('');
  const [depositando, setDepositando] = useState(false);

  const carregarMetas = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const dados = await financeiroApi.listarMetas();
      setMetas(Array.isArray(dados) ? dados : []);
    } catch (e) {
      setErro(e.message || 'Não foi possível carregar as metas.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarMetas();
  }, [carregarMetas]);

  async function criarNovaMeta() {
    const objetivo = Number(String(valorObjetivo).replace(',', '.'));
    const acumulado = valorAcumuladoInicial.trim()
      ? Number(String(valorAcumuladoInicial).replace(',', '.'))
      : 0;

    if (!nomeMeta.trim()) {
      mostrarAlerta('Atenção', 'Informe o nome da meta.');
      return;
    }
    if (!objetivo || objetivo <= 0) {
      mostrarAlerta('Atenção', 'Informe um valor objetivo maior que zero.');
      return;
    }

    setSalvandoMeta(true);
    try {
      const payload = {
        nome: nomeMeta.trim(),
        valorObjetivo: objetivo,
        valorAcumulado: Number.isFinite(acumulado) ? acumulado : 0,
      };
      if (dataAlvo.trim()) {
        payload.dataAlvo = dataAlvo.trim();
      }

      await financeiroApi.criarMeta(payload);
      setModalNovaVisible(false);
      setNomeMeta('');
      setValorObjetivo('');
      setValorAcumuladoInicial('');
      setDataAlvo('');
      await carregarMetas();
    } catch (e) {
      mostrarAlerta('Erro ao criar meta', e.message || 'Tente novamente.');
    } finally {
      setSalvandoMeta(false);
    }
  }

  function abrirEdicaoMeta(meta) {
    setMetaEditando(meta);
    setNomeMetaEdit(meta.nome || '');
    setValorObjetivoEdit(
      meta.valorObjetivo != null ? String(meta.valorObjetivo) : ''
    );
    setValorAcumuladoEdit(
      meta.valorAcumulado != null ? String(meta.valorAcumulado) : ''
    );
    setDataAlvoEdit(meta.dataAlvo || '');
  }

  function fecharEdicaoMeta() {
    if (atualizandoMeta) return;
    setMetaEditando(null);
  }

  async function salvarEdicaoMeta() {
    if (!metaEditando) return;

    const objetivo = Number(String(valorObjetivoEdit).replace(',', '.'));
    const acumulado = valorAcumuladoEdit.trim()
      ? Number(String(valorAcumuladoEdit).replace(',', '.'))
      : 0;

    if (!nomeMetaEdit.trim()) {
      mostrarAlerta('Atenção', 'Informe o nome da meta.');
      return;
    }
    if (!objetivo || objetivo <= 0) {
      mostrarAlerta('Atenção', 'Informe um valor objetivo maior que zero.');
      return;
    }

    const id = metaEditando.idMeta ?? metaEditando.id;
    setAtualizandoMeta(true);
    try {
      const payload = {
        nome: nomeMetaEdit.trim(),
        valorObjetivo: objetivo,
        valorAcumulado: Number.isFinite(acumulado) ? acumulado : 0,
      };
      if (dataAlvoEdit.trim()) {
        payload.dataAlvo = dataAlvoEdit.trim();
      }

      await financeiroApi.atualizarMeta(id, payload);
      setMetaEditando(null);
      await carregarMetas();
    } catch (e) {
      mostrarAlerta('Erro ao atualizar meta', e.message || 'Tente novamente.');
    } finally {
      setAtualizandoMeta(false);
    }
  }

  function abrirDeposito(meta) {
    setMetaDeposito(meta);
    setValorDeposito('');
  }

  async function confirmarDeposito() {
    if (!metaDeposito) return;
    const quantia = Number(String(valorDeposito).replace(',', '.'));
    if (!quantia || quantia <= 0) {
      mostrarAlerta('Atenção', 'Informe um valor de depósito maior que zero.');
      return;
    }

    const id = metaDeposito.idMeta ?? metaDeposito.id;
    setDepositando(true);
    try {
      await financeiroApi.depositarMeta(id, quantia);
      setMetaDeposito(null);
      setValorDeposito('');
      await carregarMetas();
    } catch (e) {
      mostrarAlerta('Erro ao depositar', e.message || 'Tente novamente.');
    } finally {
      setDepositando(false);
    }
  }

  async function executarExclusaoMeta(meta) {
    const id = meta.idMeta ?? meta.id;
    try {
      await financeiroApi.excluirMeta(id);
      setMetas((atuais) =>
        atuais.filter((item) => String(item.idMeta ?? item.id) !== String(id))
      );
    } catch (e) {
      mostrarAlerta('Erro ao excluir', e.message || 'Tente novamente.');
    }
  }

  function pedirConfirmacaoExclusao(meta) {
    const tituloMeta = meta.nome || 'esta meta';
    const msg = `Deseja excluir a meta "${tituloMeta}"?`;
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) {
        executarExclusaoMeta(meta);
      }
      return;
    }
    Alert.alert('Excluir meta', msg, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => executarExclusaoMeta(meta),
      },
    ]);
  }

  return (
    <View style={estilos.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={estilos.conteudo}
      >
        <View style={estilos.cabecalho}>
          <View>
            <Text style={estilos.subtitulo}>
              Planejamento e conquistas
            </Text>
            <Text style={estilos.titulo}>Metas</Text>
          </View>

          <TouchableOpacity
            style={estilos.botaoAdicionar}
            onPress={() => setModalNovaVisible(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {carregando ? (
          <View style={estilos.centro}>
            <ActivityIndicator size="large" color="#D92344" />
            <Text style={estilos.textoSecundario}>Carregando metas...</Text>
          </View>
        ) : erro ? (
          <View style={estilos.caixaErro}>
            <Text style={estilos.textoErro}>{erro}</Text>
            <TouchableOpacity style={estilos.botaoTentar} onPress={carregarMetas}>
              <Text style={estilos.textoBotaoTentar}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : metas.length === 0 ? (
          <View style={estilos.estadoVazio}>
            <Ionicons name="flag-outline" size={34} color="#D92344" />
            <Text style={estilos.tituloVazio}>Nenhuma meta cadastrada</Text>
            <Text style={estilos.textoSecundario}>
              Crie sua primeira meta financeira para acompanhar o progresso.
            </Text>
          </View>
        ) : (
          metas.map((meta, index) => {
            const idChave = String(meta.idMeta ?? meta.id ?? index);
            const percentual = Math.min(
              100,
              Math.max(0, Number(meta.percentualRealizado) || 0)
            );

            return (
              <View key={idChave} style={estilos.cartaoMeta}>
                <View style={estilos.topoCartao}>
                  <View style={{ flex: 1 }}>
                    <Text style={estilos.nomeMeta}>{meta.nome}</Text>
                    {meta.statusMeta ? (
                      <Text style={estilos.statusMeta}>
                        Status: {meta.statusMeta}
                      </Text>
                    ) : null}
                  </View>

                  <View style={estilos.acoesTopo}>
                    <TouchableOpacity
                      onPress={() => abrirEdicaoMeta(meta)}
                      style={estilos.botaoEditarIcone}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${meta.nome}`}
                    >
                      <Ionicons
                        name="create-outline"
                        size={18}
                        color="#555555"
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => pedirConfirmacaoExclusao(meta)}
                      style={estilos.botaoExcluirIcone}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${meta.nome}`}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color="#D92344"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={estilos.linhaValores}>
                  <Text style={estilos.valorAcumulado}>
                    {formatarMoeda(meta.valorAcumulado)}
                  </Text>
                  <Text style={estilos.valorObjetivo}>
                    de {formatarMoeda(meta.valorObjetivo)} ({percentual.toFixed(0)}%)
                  </Text>
                </View>

                <View style={estilos.barraFundo}>
                  <View
                    style={[estilos.barraPreenchida, { width: `${percentual}%` }]}
                  />
                </View>

                <View style={estilos.detalhesGrid}>
                  <Text style={estilos.detalheTexto}>
                    Restante: {formatarMoeda(meta.valorRestante)}
                  </Text>
                  {meta.valorMensalNecessario != null ? (
                    <Text style={estilos.detalheTexto}>
                      Mensal: {formatarMoeda(meta.valorMensalNecessario)}
                    </Text>
                  ) : null}
                  {Number(meta.valorExcedente) > 0 ? (
                    <Text style={estilos.excedenteTexto}>
                      Excedente: {formatarMoeda(meta.valorExcedente)}
                    </Text>
                  ) : null}
                </View>

                <TouchableOpacity
                  style={estilos.botaoDepositar}
                  onPress={() => abrirDeposito(meta)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
                  <Text style={estilos.textoBotaoDepositar}>Depositar</Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modal Nova Meta */}
      <Modal
        visible={modalNovaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalNovaVisible(false)}
      >
        <View style={estilos.fundoModal}>
          <View style={estilos.caixaModal}>
            <Text style={estilos.tituloModal}>Nova meta</Text>

            <Text style={estilos.rotuloCampo}>Nome da meta</Text>
            <TextInput
              style={estilos.input}
              placeholder="Ex.: Reserva de emergência"
              value={nomeMeta}
              onChangeText={setNomeMeta}
            />

            <Text style={estilos.rotuloCampo}>Valor objetivo (R$)</Text>
            <TextInput
              style={estilos.input}
              placeholder="5000.00"
              keyboardType="numeric"
              value={valorObjetivo}
              onChangeText={setValorObjetivo}
            />

            <Text style={estilos.rotuloCampo}>Valor inicial (opcional)</Text>
            <TextInput
              style={estilos.input}
              placeholder="0.00"
              keyboardType="numeric"
              value={valorAcumuladoInicial}
              onChangeText={setValorAcumuladoInicial}
            />

            <Text style={estilos.rotuloCampo}>Data alvo (AAAA-MM-DD, opcional)</Text>
            <TextInput
              style={estilos.input}
              placeholder="2027-06-30"
              value={dataAlvo}
              onChangeText={setDataAlvo}
            />

            <View style={estilos.rodapeModal}>
              <TouchableOpacity
                style={estilos.botaoSecundario}
                onPress={() => setModalNovaVisible(false)}
                disabled={salvandoMeta}
              >
                <Text style={estilos.textoBotaoSecundario}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={estilos.botaoPrimario}
                onPress={criarNovaMeta}
                disabled={salvandoMeta}
              >
                <Text style={estilos.textoBotaoPrimario}>
                  {salvandoMeta ? 'Salvando...' : 'Salvar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Editar Meta */}
      <Modal
        visible={Boolean(metaEditando)}
        transparent
        animationType="fade"
        onRequestClose={fecharEdicaoMeta}
      >
        <View style={estilos.fundoModal}>
          <View style={estilos.caixaModal}>
            <Text style={estilos.tituloModal}>Editar meta</Text>

            <Text style={estilos.rotuloCampo}>Nome da meta</Text>
            <TextInput
              style={estilos.input}
              placeholder="Ex.: Reserva de emergência"
              value={nomeMetaEdit}
              onChangeText={setNomeMetaEdit}
            />

            <Text style={estilos.rotuloCampo}>Valor objetivo (R$)</Text>
            <TextInput
              style={estilos.input}
              placeholder="5000.00"
              keyboardType="numeric"
              value={valorObjetivoEdit}
              onChangeText={setValorObjetivoEdit}
            />

            <Text style={estilos.rotuloCampo}>Valor acumulado (opcional)</Text>
            <TextInput
              style={estilos.input}
              placeholder="0.00"
              keyboardType="numeric"
              value={valorAcumuladoEdit}
              onChangeText={setValorAcumuladoEdit}
            />

            <Text style={estilos.rotuloCampo}>Data alvo (AAAA-MM-DD, opcional)</Text>
            <TextInput
              style={estilos.input}
              placeholder="2027-06-30"
              value={dataAlvoEdit}
              onChangeText={setDataAlvoEdit}
            />

            <View style={estilos.rodapeModal}>
              <TouchableOpacity
                style={estilos.botaoSecundario}
                onPress={fecharEdicaoMeta}
                disabled={atualizandoMeta}
              >
                <Text style={estilos.textoBotaoSecundario}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={estilos.botaoPrimario}
                onPress={salvarEdicaoMeta}
                disabled={atualizandoMeta}
              >
                <Text style={estilos.textoBotaoPrimario}>
                  {atualizandoMeta ? 'Salvando...' : 'Salvar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Depositar */}
      <Modal
        visible={Boolean(metaDeposito)}
        transparent
        animationType="fade"
        onRequestClose={() => setMetaDeposito(null)}
      >
        <View style={estilos.fundoModal}>
          <View style={estilos.caixaModal}>
            <Text style={estilos.tituloModal}>
              Depositar em {metaDeposito?.nome}
            </Text>

            <Text style={estilos.rotuloCampo}>Valor do depósito (R$)</Text>
            <TextInput
              style={estilos.input}
              placeholder="100.00"
              keyboardType="numeric"
              value={valorDeposito}
              onChangeText={setValorDeposito}
            />

            <View style={estilos.rodapeModal}>
              <TouchableOpacity
                style={estilos.botaoSecundario}
                onPress={() => setMetaDeposito(null)}
                disabled={depositando}
              >
                <Text style={estilos.textoBotaoSecundario}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={estilos.botaoPrimario}
                onPress={confirmarDeposito}
                disabled={depositando}
              >
                <Text style={estilos.textoBotaoPrimario}>
                  {depositando ? 'Enviando...' : 'Confirmar'}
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
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  conteudo: { padding: 20, paddingBottom: 32 },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  subtitulo: { fontSize: 12, color: '#888888' },
  titulo: { fontSize: 25, fontWeight: '800', color: '#252525' },
  botaoAdicionar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#D92344',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centro: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  textoSecundario: { fontSize: 13, color: '#777777', textAlign: 'center' },
  caixaErro: {
    backgroundColor: '#FCE8E6',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  textoErro: { color: '#D92344', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  botaoTentar: {
    backgroundColor: '#D92344',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  textoBotaoTentar: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  estadoVazio: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  tituloVazio: { fontSize: 16, fontWeight: '700', color: '#252525' },
  cartaoMeta: {
    borderWidth: 1,
    borderColor: '#EEEEEE',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  topoCartao: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  nomeMeta: { fontSize: 16, fontWeight: '800', color: '#252525' },
  statusMeta: { fontSize: 11, color: '#666666', marginTop: 2, fontWeight: '600' },
  acoesTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  botaoEditarIcone: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#F6F6F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoExcluirIcone: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#FCE8E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  linhaValores: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  valorAcumulado: { fontSize: 15, fontWeight: '800', color: '#238B45' },
  valorObjetivo: { fontSize: 12, color: '#777777' },
  barraFundo: {
    height: 8,
    borderRadius: 99,
    backgroundColor: '#F0F0F0',
    overflow: 'hidden',
    marginBottom: 10,
  },
  barraPreenchida: {
    height: '100%',
    backgroundColor: '#D92344',
    borderRadius: 99,
  },
  detalhesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
  },
  detalheTexto: { fontSize: 12, color: '#555555' },
  excedenteTexto: { fontSize: 12, color: '#238B45', fontWeight: '700' },
  botaoDepositar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#D92344',
    paddingVertical: 10,
    borderRadius: 12,
  },
  textoBotaoDepositar: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  fundoModal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  caixaModal: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  tituloModal: { fontSize: 17, fontWeight: '800', color: '#252525', marginBottom: 8 },
  rotuloCampo: { fontSize: 12, fontWeight: '700', color: '#444', marginTop: 10, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    backgroundColor: '#FAFAFA',
  },
  rodapeModal: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  botaoSecundario: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F2F2F2',
  },
  textoBotaoSecundario: { fontSize: 13, fontWeight: '700', color: '#555' },
  botaoPrimario: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#D92344',
  },
  textoBotaoPrimario: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});