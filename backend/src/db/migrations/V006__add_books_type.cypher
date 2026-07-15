// 1. יצירת ישויות חדשות מסוג Book
CREATE (b1:Book {title: 'Torah', language: 'Hebrew'})
CREATE (b2:Book {title: 'Talmud', language: 'Aramaic/Hebrew'})

WITH b1, b2
// 2. מציאת רש"י בגרף
MATCH (r:User {name: 'Rashi'})

// 3. יצירת קשרים המבטאים כתיבה או פירוש
CREATE (r)-[:WROTE_COMMENTARY_ON]->(b1)
CREATE (r)-[:WROTE_COMMENTARY_ON]->(b2);
