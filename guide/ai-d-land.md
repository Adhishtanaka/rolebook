### 1. Landing zone and access
**AI helps:** AI explains cloud words, compares options and writes the first role table and Terraform.
**Typical trap:** AI gives a role `*:*` (“all rights”) because then nothing fails.

**Example prompt**

```
We are 2 people with 1 app. Suggest cloud accounts and a role
table: who may read or write in dev, staging and production.
Smallest rights that work. For each right, say why it is needed.
```

**A human must check:** Who gets write access to production. Where data may live by law. Real prices.
The full step, with code
