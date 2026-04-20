# Aprendendo estratégias de cache (Cache-Aside, Write-Through, Write-Behind)

## O que é cache?

Cache é uma cada intermediária de armazenamento de dados entre a fonte de dados original (golden source) e os consumidores (aplicações, serviços, etc). O objetivo é otimizar o acesso a dados, reduzindo a latência e a carga na fonte de dados original. O cache pode ser implementado em memória (RAM) ou em armazenamento persistente (disco), e é comumente usado para melhorar o desempenho de sistemas que acessam dados frequentemente.

## Que tipo de dados podem ser armazenados em cache?

A camada de cache permite armazenar qualquer tipo de dados desde conteúdos estáticos, como imagens, arquivos, páginas web, até dados dinâmicos, como resultados de consultas a bancos de dados, sessões de usuários, e respostas de APIs. Dados que são acessados frequentemente e que não mudam com frequência são os melhores candidatos para serem armazenados em cache, mas é importante considerar a natureza dos dados e a necessidade de consistência ao decidir o que armazenar em cache, pois dados altamente voláteis podem não ser adequados para cache.

## Métricas de monitoração de cache

Basicamente, para metrificar a eficiência de um cache, podemos monitorar as seguintes métricas:

- Cache Hit: O número de vezes que uma solicitação de dados é atendida com sucesso a partir do cache.
- Cache Miss: O número de vezes que uma solicitação de dados não é atendida a partir do cache, exigindo acesso à fonte de dados original.
- Hit Rate: A proporção de cache hits em relação ao total de solicitações (hits + misses), expressa como uma porcentagem.

Caso o cache miss esteja muito alto, isso pode indicar que o cache não está sendo eficaz, seja porque os dados armazenados em cache não são relevantes para as solicitações ou porque o cache está expirando com muita frequência. Por outro lado, um hit rate alto sugere que o cache está funcionando bem, atendendo a maioria das solicitações de dados.

## Cache in-memory vs cache distribuído

O cache in-memory, ou em memória, é quando armazenamos o dado diretamente na RAM da aplicação consumidora, tendo menos latência de rede e aumentando a performance, mas com a limitação de não ser compartilhado entre múltiplas instâncias da aplicação. Já o cache distribuído é quando o cache é armazenado em um sistema separado, como Redis ou Memcached, permitindo que múltiplas instâncias da aplicação acessem o mesmo cache, mas com uma latência de rede adicional.

## Estratégias de cache

- Cache-Aside: A aplicação é responsável por ler e escrever no cache. Quando a aplicação precisa de um dado, ela primeiro verifica o cache. Se o dado estiver presente (cache hit), ele é retornado. Se não estiver presente (cache miss), a aplicação busca o dado na fonte de dados original, armazena-o no cache e depois o retorna.
- Write-Through: A aplicação escreve os dados tanto na fonte de dados original quanto no cache ao mesmo tempo. Isso garante que o cache esteja sempre atualizado, mas pode introduzir uma latência adicional na escrita.
- Write-Behind: A aplicação escreve os dados apenas no cache, e um processo separado é responsável por sincronizar os dados do cache para a fonte de dados original em segundo plano. Isso pode melhorar a performance de escrita, mas introduz o risco de perda de dados se o cache falhar antes que os dados sejam sincronizados.
- CDN (Content Delivery Network): Uma rede de servidores distribuídos geograficamente que armazenam em cache conteúdos estáticos, como imagens, vídeos e arquivos, para entregar esses conteúdos de forma rápida aos usuários com base em sua localização geográfica.

## Implementação prática e resultados

Para observar o funcionamento das estratégias de cache, dentro desse repositório contém algumas implementações práticas para cada estratégia, elas seguem a mesma linha de projeto uma API que retorna usuários, utilizando um banco de dados PostgreSQL como fonte de dados original e o Redis/In-Memory como cache.

### Cache-Aside

A aplicação de cache-aside, armazena em memória o resultado de uma busca de usuário por ID, como observado a primeira requisição demora mais do que as próximas, que são atendidas a partir do cache.

```
curl -X GET http://localhost:3000/users/491

# Output:

Received request for /users/491
Cache miss for user ID: 491
Connecting to the database to fetch user with ID: 491...
Request processed in 28.70 ms

Request processed in 28.70 ms
Received request for /users/491
Request processed in 0.43 ms
```

### Write-Through

Na aplicação de write-through, o cache é atualizado imediatamente após a criação de um novo usuário, garantindo que o cache esteja sempre atualizado. As requisições subsequentes para o mesmo usuário são atendidas a partir do cache, resultando em uma resposta mais rápida.

```

curl -i -X POST http://localhost:3000/users -H "Content-Type: application/json" -d '{"name": "Anakin Skywalker", "email": "anakin@email.com"}'

# Output:
Received request for /users
Request processed in 55.40 ms
{"id":501,"name":"Anakin Skywalker","email":"anakin@email.com"}

curl -X GET http://localhost:3000/users/501

Received request for /users/501
Cache hit for user ID: 501
Request processed in 4.68 ms
```

Buscando um usuário que não existe em cache para observar o cache miss:

```
curl -X GET http://localhost:3000/users/499
Cache miss for user ID: 499
Connecting to the database to fetch user with ID: 499...
Request processed in 25.98 ms
```

### Write-Behind

Na aplicação de write-behind, os dados são escritos apenas no cache, e um processo separado é responsável por sincronizar os dados do cache para a fonte de dados original em segundo plano. Isso pode melhorar a performance de escrita, mas introduz o risco de perda de dados se o cache falhar antes que os dados sejam sincronizados.

```
curl -i -X POST http://localhost:3000/users -H "Content-Type: application/json" -d '{"name": "Anakin Skywalker", "email": "anakin@email.com"}'

# Output:

[0] Received request for /users
[0] Added to queue: {"id":"4c9ef5c6-bf8e-49fd-8442-0face39c8a77","name":"Anakin Skywalker","email":"anakin@email.com"}
[0] Request processed in 85.72 ms
[1] Processing message: {"id":"4c9ef5c6-bf8e-49fd-8442-0face39c8a77","name":"Anakin Skywalker","email":"anakin@email.com"}
[1] Connecting to the database to create user: {"id":"4c9ef5c6-bf8e-49fd-8442-0face39c8a77","name":"Anakin Skywalker","email":"anakin@email.com"}...
[1] User created: {"id":"4c9ef5c6-bf8e-49fd-8442-0face39c8a77","name":"Anakin Skywalker","email":"anakin@email.com"}
```

Buscando o usuário criado para observar o cache hit:

```
curl -X GET http://localhost:3000/users/4c9ef5c6-bf8e-49fd-8442-0face39c8a77

[0] Received request for /users/4c9ef5c6-bf8e-49fd-8442-0face39c8a77
[0] Cache hit for user ID: 4c9ef5c6-bf8e-49fd-8442-0face39c8a77
[0] Request processed in 4.34 ms
```

## CDN

A implementação da CDN é um pouco diferente, ela armazena em cache o conteúdo estático de uma página web, a primeira requisição para a página demora mais do que as próximas, que são atendidas a partir do cache da CDN.

```
curl -X GET http://localhost:8080

# Output:
Cache key for request: f837ebeb4c2981ad9c64b70d0b0d18724c76c60781b9e4bf7a582510df7ada39
Cache miss
Request / processed in:  111.8909ms
Cache key for request: f837ebeb4c2981ad9c64b70d0b0d18724c76c60781b9e4bf7a582510df7ada39
Cache hit
Request / processed in:  1.0356ms
```

## Conclusão

Cada estratégia atende diferentes cenários e vale fazer o trade-off entre as vantagens e desvantangens, geralmente o cache-aside é mais simples e atende a maioria dos casos, mas quando precisamos de uma consistência mais forte, o write-through pode ser a melhor escolha, e quando a performance de escrita é crítica, o write-behind pode ser a melhor opção.
