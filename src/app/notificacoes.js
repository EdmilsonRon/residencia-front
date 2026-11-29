import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { financeiroApi } from '../services/api';

function normalizarLista(resposta, chavesPossiveis = []) {
  if (Array.isArray(resposta)) return resposta;
  if (!resposta || typeof resposta !== 'object') return [];

  for (const chave of chavesPossiveis) {
    if (Array.isArray(resposta[chave])) {
      return resposta[chave];
    }
  }
  return [];
}

export default function Notificacoes() {
  const [abaAtiva, setAbaAtiva] = useState('alertas'); // 'alertas' | 'recomendacoes'
  const [alertas, setAlertas] = useState([]);
  const [recomendacoes, setRecomendacoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregarDados = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const [resAlertas, resRecomendacoes] = await Promise.all([
        financeiroApi.getAlertas(),
        financeiroApi.getRecomendacoes(),
      ]);

      setAlertas(
        normalizarLista(resAlertas, ['alertas', 'insights', 'itens', 'dados'])
      );
      setRecomendacoes(
        normalizarLista(resRecomendacoes, [
          'recomendacoes',
          'sugestoes',
          'itens',
          'dados',
        ])
      );
    } catch (e) {
      setErro(e.message || 'Não foi possível carregar as notificações.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  const listaAtual = abaAtiva === 'alertas' ? alertas : recomendacoes;

  function obterVisualItem(item, index) {
    const nivel = String(
      item.severidade || item.nivel || item.prioridade || item.tipo || ''
    ).toUpperCase();

    if (abaAtiva === 'recomendacoes') {
      return {
        icone: 'bulb-outline',
        corIcone: '#238B45',
        corFundo: '#E8F5E9',
        titulo: item.titulo || item.categoria || `Recomendação ${index + 1}`,
        mensagem:
          item.mensagem || item.descricao || item.recomendacao || item.texto || '',
      };
    }

    const critico =
      nivel.includes('CRITIC') ||
      nivel.includes('ALTA') ||
      nivel.includes('EXCED') ||
      nivel.includes('PERIGO');

    return {
      icone: critico ? 'warning-outline' : 'notifications-outline',
      corIcone: critico ? '#D92344' : '#E67E22',
      corFundo: critico ? '#FCE8E6' : '#FFF3E0',
      titulo: item.titulo || item.tipo || item.categoria || `Alerta ${index + 1}`,
      mensagem: item.mensagem || item.descricao || item.insight || item.texto || '',
    };
  }

  return (
    <View style={estilos.container}>
      {/* Cabeçalho estilo referência */}
      <View style={estilos.cabecalho}>
        <TouchableOpacity
          style={estilos.botaoVoltar}
          onPress={() => router.back()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={24} color="#D92344" />
        </TouchableOpacity>

        <Text style={estilos.tituloHeader}>Notificações</Text>

        <View style={estilos.espacoDireita} />
      </View>

      {/* Abas superiores */}
      <View style={estilos.barraAbas}>
        <TouchableOpacity
          style={[
            estilos.aba,
            abaAtiva === 'alertas' && estilos.abaAtiva,
          ]}
          onPress={() => setAbaAtiva('alertas')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              estilos.textoAba,
              abaAtiva === 'alertas' && estilos.textoAbaAtiva,
            ]}
          >
            Alertas e insights{alertas.length > 0 ? ` (${alertas.length})` : ''}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            estilos.aba,
            abaAtiva === 'recomendacoes' && estilos.abaAtiva,
          ]}
          onPress={() => setAbaAtiva('recomendacoes')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              estilos.textoAba,
              abaAtiva === 'recomendacoes' && estilos.textoAbaAtiva,
            ]}
          >
            Recomendações
            {recomendacoes.length > 0 ? ` (${recomendacoes.length})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Conteúdo */}
      {carregando ? (
        <View style={estilos.estadoCentral}>
          <ActivityIndicator size="large" color="#D92344" />
          <Text style={estilos.subtituloVazio}>Carregando notificações...</Text>
        </View>
      ) : erro ? (
        <View style={estilos.estadoCentral}>
          <Text style={estilos.textoErro}>{erro}</Text>
          <TouchableOpacity style={estilos.botaoTentar} onPress={carregarDados}>
            <Text style={estilos.textoBotaoTentar}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      ) : listaAtual.length === 0 ? (
        <View style={estilos.estadoCentral}>
          <Text style={estilos.tituloVazio}>Sem notificações</Text>
          <Text style={estilos.subtituloVazio}>
            Quando você tiver uma notificação, ela vai aparecer aqui.
          </Text>

          <View style={estilos.circuloInfo}>
            <Ionicons
              name="information-circle-outline"
              size={28}
              color="#555555"
            />
          </View>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={estilos.listaConteudo}
        >
          {listaAtual.map((item, index) => {
            const visual = obterVisualItem(item, index);
            return (
              <View key={item.id ?? index} style={estilos.cartaoNotificacao}>
                <View
                  style={[
                    estilos.iconeBox,
                    { backgroundColor: visual.corFundo },
                  ]}
                >
                  <Ionicons
                    name={visual.icone}
                    size={22}
                    color={visual.corIcone}
                  />
                </View>

                <View style={estilos.textoBox}>
                  <Text style={estilos.tituloItem}>{visual.titulo}</Text>
                  {visual.mensagem ? (
                    <Text style={estilos.mensagemItem}>{visual.mensagem}</Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
  },
  botaoVoltar: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloHeader: {
    fontSize: 18,
    fontWeight: '800',
    color: '#252525',
  },
  espacoDireita: {
    width: 36,
  },
  barraAbas: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  aba: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  abaAtiva: {
    borderBottomColor: '#D92344',
  },
  textoAba: {
    fontSize: 13,
    fontWeight: '700',
    color: '#888888',
  },
  textoAbaAtiva: {
    color: '#D92344',
  },
  estadoCentral: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 40,
  },
  tituloVazio: {
    fontSize: 20,
    fontWeight: '800',
    color: '#252525',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtituloVazio: {
    fontSize: 13,
    color: '#777777',
    textAlign: 'center',
    lineHeight: 20,
  },
  circuloInfo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#F3F3F3',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  textoErro: {
    color: '#D92344',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  botaoTentar: {
    backgroundColor: '#D92344',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  textoBotaoTentar: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  listaConteudo: {
    padding: 20,
    gap: 12,
  },
  cartaoNotificacao: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    backgroundColor: '#FFFFFF',
  },
  iconeBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBox: {
    flex: 1,
  },
  tituloItem: {
    fontSize: 14,
    fontWeight: '800',
    color: '#252525',
    marginBottom: 4,
  },
  mensagemItem: {
    fontSize: 13,
    color: '#666666',
    lineHeight: 19,
  },
});