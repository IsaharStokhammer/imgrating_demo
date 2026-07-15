CREATE (c: Costumer {name: 'Avi'})

MATCH (s1: Store {name: 'Bnei braq'})
CREATE (c)-[:IS_COSRUMER_OF]->(s1);