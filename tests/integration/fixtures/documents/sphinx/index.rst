.. This comment names a file, and it is no link: `Usage <guide/usage.rst>`_

   .. image:: pictures/plan.png

   A Title In A Comment
   ====================

.. |project| replace:: The *Kettle* project
.. |logo| image:: pictures/logo.png
.. _the manual: guide/usage.rst
.. _elsewhere: https://example.com/guide/usage.rst
.. __: guide/install.rst#from-source
.. _ask us: kettle@example.com

=======================
|project|: ``kettle`` 2
=======================

:Author: Nobody
:orphan:

|logo| |version|

|project| boils water, and *only* water; see `the manual`_ or `the notes <guide/notes/first.rst>`__.
What it is made of is in :download:`its code <code/kettle.c>`.

.. toctree::
   :maxdepth: 2
   :caption: Contents

   guide/install
   Using it <guide/usage>
   /guide/notes/second
   guide/nowhere
   A site of its own <https://example.com/>
   self
   genindex

.. toctree::
   :glob:
   :hidden:

   guide/notes/*
   guide/usag?

1. Underlined
-------------

- One item, with `a link <guide/install.rst>`_::

    `Not a link <code/kettle.c>`_, since it is literal

  - and one in it that runs over
    a line: `the
    plan <pictures/plan.png>`_

A. Porter wrote this line, which is no list.
The next begins with a capital all the same.

A term
   Its meaning, where a title may not stand.

   Not A Title
   -----------

.. note:: It is hot.

   See :doc:`guide/usage`, :doc:`the other way </guide/install>` and :doc:`guide/usage/`.

.. code-block:: rst

   See `this <guide/notes/first.rst>`_

   Title In Code
   =============

.. a-directive-of-our-own::

   `Nobody knows <guide/notes/second.rst>`_ whether this is prose.

.. literalinclude:: code/kettle.c
   :lines: 1-3

.. figure:: /pictures/plan.*
   :target: guide/install.rst

   The plan, `as drawn <pictures/plan.png>`_

~~~~~~~~~~~~~~~~~~
  Over And Under
~~~~~~~~~~~~~~~~~~

+----------------------+-----------------------------+
| Part                 | Where                       |
+======================+=============================+
| The lid              | `here                       |
|                      | <guide/notes/first.rst>`_   |
+----------------------+-----------------------------+

=====================  ==============
Part                   Where
=====================  ==============
:doc:`guide/install`   the base
\*                     `code <code/>`_
=====================  ==============

Ends with two colons: ::

> `quoted <guide/notes/second.rst>`_
> and quoted

Deeper
~~~~~~

Short
--
is no title, and ``two ticks <code/kettle.c>`_`` are no link. Neither is \`this <guide/usage.rst>`_.

Up Again
--------

.. include:: ../SOURCES.md

.. raw:: html

   <a href="guide/install.rst">Raw</a>

.. only:: html

   Only Here
   ~~~~~~~~~

   `For the page <guide/install.rst>`_

.. rubric:: No title either

--------------

* * *

>>> print("`a <guide/usage.rst>`_")

The End
-------
