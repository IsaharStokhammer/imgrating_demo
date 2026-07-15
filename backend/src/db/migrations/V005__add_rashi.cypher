// יצירת הדמות החינוכית של רש"י עם שדה טלפון כנדרש
CREATE (u:User {name: 'Rashi', email: 'rashi@example.com', phone: '0521112222'})

WITH u
// חיבור שלו בגרף למשתמשים הקיימים לצורך הלימוד והקשר
MATCH (b:User {name: 'Bob', email: 'bob@example.com'})

CREATE (u)-[:TEACHER_OF]->(b);