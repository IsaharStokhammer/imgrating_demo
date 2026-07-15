CREATE (u1:User {name: 'Alice', email: 'alice@example.com', phone: '0501111111'})
CREATE (u2:User {name: 'Bob', email: 'bob@example.com', phone: '0502222222'})
CREATE (u3:User {name: 'Charlie', email: 'charlie@example.com', phone: '0503333333'})

CREATE (u1)-[:FRIEND_OF]->(u2)
CREATE (u2)-[:FRIEND_OF]->(u3)
CREATE (u3)-[:FRIEND_OF]->(u1);